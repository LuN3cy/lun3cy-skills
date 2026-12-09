#!/usr/bin/env python3
"""Run CineViz's shared TypeScript measurement core; does not decode media."""
import argparse,json,os,shutil,subprocess
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--cineviz-root',type=Path,required=True);p.add_argument('--project',type=Path,required=True);p.add_argument('--start',type=float,default=0);p.add_argument('--end',type=float);args=p.parse_args()
node=os.environ.get('CINEVIZ_NODE') or shutil.which('node')
if not node:p.error('Node 24 is required; set CINEVIZ_NODE if it is not on PATH')
cli=args.cineviz_root.resolve()/'tools/research-cli.mjs'
if not cli.is_file():p.error('The selected CineViz checkout has no shared research CLI')
request={'operation':'summarize','project_path':str(args.project.resolve(strict=True)),'start':args.start,'end':args.end}
r=subprocess.run([node,str(cli)],input=json.dumps(request),text=True,capture_output=True,timeout=30)
if r.returncode:raise SystemExit(r.stderr)
print(json.dumps(json.loads(r.stdout),ensure_ascii=False,indent=2))
