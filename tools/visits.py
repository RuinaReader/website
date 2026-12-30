#!/usr/bin/env python3
"""Shows how often the website was opened, per day. Usage: tools/visits.py [days, up to 30]

There is no counter on the page. Cloudflare counts how often each file is sent, as every web server can:
- opened: page.js was asked for. Browsers do that on every visit, most bots never do.
- new: the font was sent. Browsers keep it for 30 days, so this is roughly the number of new visitors.
Test browsers without a window are left out. Needs `wrangler login`. These are only totals: the script doesn't ask who it was.
"""
import json, subprocess, sys, urllib.request
from datetime import datetime, timedelta, timezone

HOST, ZONE = "ruina.syu.nl.eu.org", "syu.nl.eu.org"
days = min(int(sys.argv[1]) if len(sys.argv) > 1 else 7, 30)
token = subprocess.run(["wrangler", "auth", "token"], capture_output=True, text=True, check=True).stdout.split()[-1]


def ask(path, body=None):
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json", "User-Agent": "visits"}
    request = urllib.request.Request(f"https://api.cloudflare.com/client/v4/{path}", body and json.dumps(body).encode(), headers)
    return json.load(urllib.request.urlopen(request, timeout=30))


zone = ask(f"zones?name={ZONE}")["result"][0]["id"]
now = datetime.now(timezone.utc)
since = now - timedelta(days=days) + timedelta(minutes=1)
query = """query($zone: string, $filter: ZoneHttpRequestsAdaptiveGroupsFilter_InputObject) { viewer { zones(filter: {zoneTag: $zone}) {
  httpRequestsAdaptiveGroups(limit: 500, filter: $filter, orderBy: [date_ASC]) { count dimensions { date clientRequestPath edgeResponseStatus } } } } }"""
answer = ask("graphql", {"query": query, "variables": {"zone": zone, "filter": {
    "clientRequestHTTPHost": HOST, "requestSource": "eyeball", "userAgentBrowser_neq": "ChromeHeadless", "clientRequestPath_in": ["/page.js", "/fonts/garamond.woff2"],
    "edgeResponseStatus_in": [200, 304], "datetime_geq": f"{since:%Y-%m-%dT%H:%M:%SZ}", "datetime_leq": f"{now:%Y-%m-%dT%H:%M:%SZ}"}}})
if answer.get("errors"):
    sys.exit(answer["errors"][0]["message"])

table = {}
for row in answer["data"]["viewer"]["zones"][0]["httpRequestsAdaptiveGroups"]:
    it, day = row["dimensions"], table.setdefault(row["dimensions"]["date"], [0, 0])
    if it["clientRequestPath"] == "/page.js":
        day[0] += row["count"]
    elif it["edgeResponseStatus"] == 200:
        day[1] += row["count"]
print("day         opened   new")
for date, (opened, new) in sorted(table.items()):
    print(f"{date}  {opened:6}{new:6}")
