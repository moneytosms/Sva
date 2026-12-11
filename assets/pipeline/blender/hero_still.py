"""Render Ayu's starting pose to a PNG."""

import sys
from pathlib import Path


def main():
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(Path(__file__).resolve().parent))

    from common import arguments, write_frame
    from hero_scene import prepare

    args = arguments(default_frames=1)
    if args.frames != 1 or args.out.suffix.lower() != ".png":
        raise SystemExit("Use --frames 1 and a PNG output path for a still.")
    scene = prepare(args)
    write_frame(scene, 1, args.out)


if __name__ == "__main__":
    main()
