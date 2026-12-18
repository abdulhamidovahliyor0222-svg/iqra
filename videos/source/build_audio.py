import subprocess, sys, os

ROOT = '/workspace'
MUSIC = f'{ROOT}/downloads/iqra-launch-soundtrack.mp3'
OUTDIR = '/workspace/tools/motion-stack/iqra-film/public/audio'
SEGS = [('b1',350),('b2',8400),('b3a',16300),('b3b',19850),('b3c',23250),('b3d',26650),
        ('b3e',30100),('b3f',33050),('b4a',36300),('b4b',40250),('b4c',44250),('b5',48350)]
T = 56.0

for lang in ('uz','en'):
    inputs = ['-i', MUSIC]
    for s,_ in SEGS:
        inputs += ['-i', f'{ROOT}/downloads/vo/{lang}/{s}.mp3']
    parts = []
    parts.append(f"[0:a]atrim=0:{T},asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:st=0:d=0.45,afade=t=out:st=53.8:d=2.2,volume='0.5*(1+0.9*between(t,11.3,16.15)+0.75*between(t,5.95,8.25)+0.65*between(t,46.0,48.3))':eval=frame[m0]")
    vo_labels = []
    for i,(s,ms) in enumerate(SEGS, start=1):
        parts.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={ms}:all=1,volume=1.55[v{i}]')
        vo_labels.append(f'[v{i}]')
    parts.append(''.join(vo_labels) + f'amix=inputs={len(SEGS)}:normalize=0:duration=longest,acompressor=threshold=-16dB:ratio=3.5:attack=6:release=140:makeup=2,apad=whole_dur={T},atrim=0:{T},asplit=2[voA][voB]')
    parts.append('[m0][voB]sidechaincompress=threshold=0.02:ratio=12:attack=25:release=350:makeup=1[md]')
    parts.append('[md][voA]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.97:level=disabled,loudnorm=I=-14:TP=-1.0:LRA=11,aresample=48000[out]')
    fc = ';'.join(parts)
    out = f'{OUTDIR}/audio-{lang}.wav'
    cmd = ['ffmpeg','-y','-loglevel','error'] + inputs + ['-filter_complex', fc, '-map','[out]','-c:a','pcm_s16le','-ar','48000','-ac','2','-t',str(T),out]
    print('running', lang)
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stderr[-2000:]); sys.exit(1)
    print('wrote', out, os.path.getsize(out))
