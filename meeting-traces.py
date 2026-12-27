"""Check absence of new events inside annotated long group activities. No booking data."""
import csv
import hashlib
import io
import json
from pathlib import Path
import sys
import zipfile


def gap(events, start, end):
    edges = [start, *sorted(x for x in events if start <= x < end), end]
    return max(b - a for a, b in zip(edges, edges[1:]))


def summarize(path):
    blob = Path(path).read_bytes()
    if hashlib.sha256(blob).hexdigest() != 'eec86cfd04afe697691e1aeed529204747d9f8f1c9bed6d0019acc654047db61':
        raise ValueError('Expected the DOO-RE v3 archive')
    pauses = []
    missing = 0
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        for name in archive.namelist():
            if not name.endswith('.json') or name.split('/')[0] not in {
                'Lab_meeting', 'Seminar', 'Technical_discussion', 'Study_together'
            }:
                continue
            meta = json.loads(archive.read(name))
            start, end = meta['start_ts'], meta['end_ts']
            if end-start < 3600000:
                continue
            events, seats = [], []
            sensor = name.replace('/metadata/', '/sensor/')[:-5] + '.csv'
            data = csv.DictReader(io.StringIO(archive.read(sensor).decode('utf8')))
            for row in data:
                if row['value'].strip().lower() != 'true':
                    continue
                key = row['sensor_name']
                stamp = int(float(row['timestamp']))
                if key.startswith('Motion_'):
                    events.append(stamp)
                elif key.startswith('Seat_'):
                    seats.append(stamp)
            if not any(start <= t < end for t in events):
                missing += 1
                continue
            pauses.append([gap(events, start, end), gap(events+seats, start, end)])
    return {n: [len(pauses), missing, *[sum(p[i] >= n*60000 for p in pauses) for i in range(2)]]
            for n in (5, 10, 15, 20, 25)}


if __name__ == '__main__':
    print('// Event-gap counts derived from Kim, DOO-RE (10.6084/m9.figshare.24558619.v3), CC BY 4.0 https://creativecommons.org/licenses/by/4.0/')
    print('const meetingGaps=' + json.dumps(summarize(sys.argv[1])))
