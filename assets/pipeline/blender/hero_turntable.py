"""Render a periodic Ayu loop as consecutively numbered PNGs."""

import sys
from pathlib import Path


def main():
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(Path(__file__).resolve().parent))

    from common import LOOP_FRAMES, arguments, write_frame
    from hero_scene import prepare

    args = arguments(default_frames=LOOP_FRAMES)
    scene = prepare(args)
    for frame in range(1, args.frames + 1):
        write_frame(scene, frame, args.out / f"{frame:04d}.png")


if __name__ == "__main__":
    main()
