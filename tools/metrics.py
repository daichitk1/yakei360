"""Summarize Night.render returns, never substituting requestAnimationFrame ticks."""
from collections import defaultdict
import csv
import argparse
import json
from math import ceil
from pathlib import Path
from statistics import median


def intervals(times, duration, previous=None):
    points = times if previous is None else [previous, *times]
    gaps = sorted(b - a for a, b in zip(points, points[1:]))
    row = dict(seconds=duration/1000, draws=len(times), fps=1000*len(times)/duration)
    if gaps:
        row.update(p95=gaps[ceil(.95*len(gaps))-1], p99=gaps[ceil(.99*len(gaps))-1],
                   stalls=sum(gap > 50 for gap in gaps))
    return row


def measure(data):
    metrics = dict(mapReady=data['ready'], **data['vitals'])
    samples = []
    frames = data['frames']
    phases = data['phases']
    taps = [t for phase,t in phases if phase=='tap']
    for name,start in zip(('cold','warm'),taps):
        end = dict(phases)[name]
        first = next(t for t,_,_,_,scene,*_ in frames if start<=t<=end and scene=='osanbashi')
        metrics[name+'Draw'] = first-start
        metrics[name+'Ready'] = end-start
    for (phase,start),(next_phase,end) in zip(phases,phases[1:]):
        if phase == 'load':
            end = data['ready']
        if phase == 'tap':
            phase = next_phase+'Load'
        if phase not in ('load','coldLoad','warmLoad','look','idle','resume','fly','land'):
            continue
        times = [t for t,*_ in frames if start<=t<end]
        for k,v in intervals(times,end-start).items():
            metrics[phase+'_'+k] = v
        if times:
            metrics[phase+'_first'] = times[0]-start
        # Attribute each gap to the window in which its second frame finishes.
        for i in range(ceil((end-start)/10000)):
            left = start + 10000*i
            right = min(left+10000,end)
            values = [t for t in times if left<=t<right]
            previous = next((t for t in reversed(times) if t < left), None)
            row = intervals(values, right - left, previous)
            samples.append(dict(phase=phase,window=i,**row))
    metrics['transferBytes'] = sum(r[3] for r in data['resources'])
    metrics['spotFetches'] = sum(r[0]=='/data/osanbashi.json' for r in data['resources'])
    metrics['resizeAfterInit'] = len(data['sizes'])
    return metrics,samples


def export(directory):
    groups = defaultdict(list)
    rows = []
    for file in sorted(directory.glob('[02]-*.json')):
        data = json.loads(file.read_text())
        metrics, windows = measure(data)
        for name,value in metrics.items():
            groups[(data['mode'],name)].append(value)
        rows.extend(dict(run=file.stem,**w) for w in windows)
    with (directory/'windows.csv').open('w',newline='') as f:
        writer = csv.DictWriter(f,fieldnames='run phase window seconds draws fps p95 p99 stalls'.split())
        writer.writeheader()
        writer.writerows(rows)
    with (directory/'metrics.csv').open('w',newline='') as f:
        writer=csv.writer(f)
        writer.writerow(['mode','metric','n','median','min','max','samples'])
        for (mode,key),values in sorted(groups.items()):
            writer.writerow([mode,key,len(values),median(values),min(values),max(values),json.dumps(values)])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folders', nargs='+', type=Path)
    for folder in parser.parse_args().folders:
        export(folder)
