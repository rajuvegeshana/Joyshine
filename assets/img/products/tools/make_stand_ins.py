"""Makes the -1 (white background) and -2 (in a room) stand-in photos for
listings that have no pictures yet, with a local model so it costs nothing.

Model: FLUX.2 klein 4B (Apache 2.0), 4-bit, run by mflux on Apple silicon.
Install once:  uv tool install --python 3.12 mflux
               hf download mflux-community/flux2-klein-4b-mflux-q4 --local-dir ~/mflux-models/flux2-klein-4b-q4

Prompts live in stand_in_prompts.json so a bad picture can be fixed by
rewording one line and re-running for that id only. Existing files are
skipped, so delete one to make it again.

Usage:  python3 make_stand_ins.py [id ...]     (no ids = every listing)
"""
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)  # assets/img/products
MODEL = os.path.expanduser("~/mflux-models/flux2-klein-4b-q4")
GEN = os.path.expanduser("~/.local/bin/mflux-generate-flux2")

# Wording shared by every shot so the set reads as one catalogue, matching the
# look of the Higgsfield stand-ins already on the site.
PLA = ("3D printed in matte PLA plastic with fine, faintly visible horizontal "
       "print layer lines")
SHOTS = {
    "1": "Studio e-commerce product photo of {obj}, {pla}. Centred, three-quarter "
         "view, on a pure white seamless background with a soft natural shadow. "
         "Bright even lighting, sharp focus, no text, no logo.",
    "2": "Lifestyle product photo of {obj}, {pla}, {scene}. Warm natural light, "
         "shallow depth of field, realistic Indian home interior, the product is "
         "the clear subject, no people's faces, no text, no logo.",
}

def main(ids):
    prompts = json.load(open(os.path.join(HERE, "stand_in_prompts.json")))
    prompts.pop("_why", None)
    for pid in ids or list(prompts):
        obj, scene = prompts[pid]
        for n, tpl in SHOTS.items():
            dest = os.path.join(OUT, f"{pid}-{n}.jpg")
            if os.path.exists(dest):
                continue
            png = dest[:-4] + ".png"
            prompt = tpl.format(obj=obj, pla=PLA, scene=scene)
            subprocess.run([GEN, "--model", MODEL, "--base-model", "flux2-klein-4b",
                            "--prompt", prompt, "--width", "1024", "--height", "1024",
                            "--steps", "4", "--seed", "7", "--output", png],
                           check=True)
            # JPEG to match the rest of the folder and keep the page light.
            subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "85",
                            png, "--out", dest], check=True, capture_output=True)
            os.remove(png)
            print("made", os.path.basename(dest), flush=True)

if __name__ == "__main__":
    main(sys.argv[1:])
