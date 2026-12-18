"""Refresh one map's TMX and Dedimania leaderboards in Supabase, then re-link player profiles.

Usage:
    python update_single_map.py <map_uid> [--dry-run]

The map UID can also come from the MAP_UID environment variable (used by the GitHub workflow).
Needs SUPABASE_URL and SUPABASE_SECRET_KEY (from the environment or a .env file).
--dry-run fetches and parses everything but writes nothing to the database.
Exits non-zero on any failure so the workflow stops before exporting and deploying.
"""
from worker.libs import db_api, records_api, utils
from requests import Session, adapters
from supabase import create_client, Client
from dotenv import load_dotenv
from collections import deque
import argparse
import os
import re
import sys

LIST_COUNT = 50
SAMPLE_SIZE = 15
MAP_UID_PATTERN = re.compile(r"^[A-Za-z0-9_]{20,32}$")

def get_profile_relations(session: Session, relation_graph: dict, user_ids: list[dict], tmx_scope: set[int] | None = None) -> list[tuple[int, str]]:
    # TMX identities not yet linked to anything; optionally limited to the given TMX ids
    tmx_ids = [
        row["external_id"] for row in user_ids
        if row["provider"] == "TMX"
        and not relation_graph[utils.parse_external_id(row["external_id"], row["provider"])]
        and (tmx_scope is None or int(row["external_id"]) in tmx_scope)
    ]

    print(f"Sampling replays for {len(tmx_ids)} unlinked TMX account(s): {tmx_ids}")

    sample_ids = records_api.get_sample_replays(session, tmx_ids, LIST_COUNT, SAMPLE_SIZE)
    print("Getting logins")
    logins = records_api.find_logins(session, sample_ids)
    return logins

def update_relation_graph(client: Client, relation_graph: dict, relations: list[tuple[int, str]], dry_run: bool = False):
    for r in relations:
        tmx = int(r[0])
        login = r[1]
        relation_graph[tmx].add(login)
        if login not in relation_graph.keys():
            relation_graph[login] = {tmx}
        else:
            relation_graph[login].add(tmx)

    flagged_tmx = set()
    for node, edges in relation_graph.items():
        if type(node) == int and any((isinstance(item, int) or any(isinstance(child_item, int) for child_item in relation_graph[item] if child_item != node)) for item in edges):
            flagged_tmx.add(node)

    player_identity_update = [{"provider": "TMX", "external_id": id, "flagged": True} for id in flagged_tmx]
    print(f"Flagged TMX accounts: {sorted(flagged_tmx)}")
    if player_identity_update and not dry_run:
        db_api.upsert_players(client, player_identity_update)
    return True

def update_profiles(client: Client, session: Session, tmx_scope: set[int] | None = None, dry_run: bool = False):
    profiles = db_api.get_all_profiles(client)
    user_ids = db_api.get_all_identities(client)
    id_name_map = {int(id["external_id"]) if id["provider"]=="TMX" else id["external_id"]: id["username"] for id in user_ids}
    relation_graph = utils.construct_profile_graph(profiles, user_ids)
    relations = get_profile_relations(session, relation_graph, user_ids, tmx_scope)
    print(f"Found TMX->login relations: {relations}")
    update_relation_graph(client, relation_graph, relations, dry_run)
    update_identities = []
    updated_profiles = []
    while relation_graph:
        queue = deque()
        nodes = set()
        queue.append(list(relation_graph.keys())[0])
        while queue:
            node = queue.popleft()
            if node not in relation_graph.keys():
                continue
            for child in relation_graph[node]:
                queue.append(child)
            nodes.add(("TMX" if type(node) == int else "DEDIMANIA", node))
            update_identities.append({"provider": "TMX" if type(node) == int else "DEDIMANIA", "external_id": node})
            relation_graph.pop(node)
        updated_profiles.append(list(nodes))

    if dry_run:
        print(f"[dry run] would sync {len(updated_profiles)} profile cluster(s)")
        return
    client.table("PlayerIdentity").upsert(update_identities, on_conflict="provider, external_id").execute()
    print("Syncing relations")
    db_api.sync_connected_components(updated_profiles, id_name_map, client)

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("map_uid", nargs="?", default=os.getenv("MAP_UID"), help="UID of the map to refresh")
    parser.add_argument("--dry-run", action="store_true", help="fetch and parse, but write nothing")
    args = parser.parse_args()

    map_uid = (args.map_uid or "").strip()
    if not MAP_UID_PATTERN.match(map_uid):
        print(f"Invalid or missing map UID: {map_uid!r}", file=sys.stderr)
        return 2

    # Load variables from .env into system environment (no-op in CI, where they come from secrets)
    load_dotenv()
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_SECRET_KEY")  # service role / secret key: the tables have RLS on
    if not supabase_url or not supabase_key:
        print("SUPABASE_URL and SUPABASE_SECRET_KEY must be set.", file=sys.stderr)
        return 2

    supabase: Client = create_client(supabase_url, supabase_key)
    session = Session()
    adapter = adapters.HTTPAdapter(pool_connections=8, pool_maxsize=8)
    session.mount('https://', adapter)
    session.mount('http://', adapter)

    try:
        track = db_api.get_map_by_uid(supabase, map_uid)
        if track is None:
            print(f"Map {map_uid} is not in the database.", file=sys.stderr)
            return 1
        print(f"Refreshing {track['name']} ({map_uid})")

        recs = []
        identities = []

        print("TMX")
        tmx_recs, tmx_identities = records_api.update_tmx_recs_single_map(session, track)
        recs.extend(tmx_recs)
        identities.extend(tmx_identities)

        print("DEDIMANIA")
        dedi_recs, dedi_identities, dedi_fetched = records_api.update_dedi_recs_single_map(session, track)
        recs.extend(dedi_recs)
        identities.extend(dedi_identities)
        print(f"Fetched {len(tmx_recs)} TMX and {len(dedi_recs)} Dedimania record(s)")

        if args.dry_run:
            for r in sorted(recs, key=lambda r: r["time"]):
                print(f"  [dry run] {r['leaderboard']:<9} {r['player_identity_id']!s:<20} {r['time']:>8} {r['driven_on']}")
        else:
            db_api.upsert_players(supabase, identities)
            db_api.upsert_records(supabase, recs)
            if dedi_fetched:
                db_api.set_map_last_updated(supabase, map_uid, track["last_updated"])

        # Only this map's TMX players are sampled for login links, so a refresh stays fast
        tmx_scope = {int(i["external_id"]) for i in tmx_identities}
        print("Syncing profiles")
        update_profiles(supabase, session, tmx_scope, args.dry_run)

        if not args.dry_run:
            print("Trimming records")
            supabase.rpc("trim_map_records", {"target_map_uid": map_uid}).execute()
    finally:
        session.close()

    print("Done.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
