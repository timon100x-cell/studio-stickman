# Thumbnails and titles

Two tools that work together, both learning from the reference database `thumbs/references.json`.

## The reference database
- `references.json`: 18 videos from YouTube search "Zombie Outbreak" (animated, 5-20 min, 2026, most viewed first,
  no "Ghibli" titles; timon dropped ranks 1 and 12). Each has its title, views, thumbnail text (`|` between lines),
  red label and what the picture shows.
- `role: "full"` (8): used for text, layout, format, setting and mood.
- `role: "scene"` (10): format, setting, scene, mood and feel ONLY. **Never use any reference for art**: we draw in our
  own style (Steff, our infected, our Grok look).
- The pictures are other channels' art, so they are NOT in git. They live in `/mnt/project-files/thumbnail-db/`.
- `rules`: words and looks to avoid, max words in the big text, max title length.

## Thumbnail maker
```bash
python3 tools/thumbnail.py make PIC.jpg --text "WHICH|KEY?" --label "LOCKED IN" -o build/thumbs/which-key.jpg
python3 tools/thumbnail.py make PIC.jpg --flip --text "NO ONE'S|COMING" -o build/thumbs/roof.jpg
python3 tools/thumbnail.py split DAY1.jpg DAY30.jpg --text "DAY 1|DAY 30" --text-pos bottom -o build/thumbs/split.jpg
python3 tools/thumbnail.py sheet --role full -o build/thumbs/references.jpg  # see the references (full|scene|all)
python3 tools/thumbnail.py learn          # what the text references share + the scene ideas
```
- 1280x720, line 1 white, line 2 yellow (`--style danger` = red), thick black outline, red rounded label.
- The text goes on the side away from Steff's white face (or the calmer corner), shrinks to fit,
  and warns when it touches a face, uses an avoided word or has too many words.
- Every thumbnail also gets `<name>-phone.jpg`: the full size next to the size a phone shows.
- Make the Grok picture with NO text and with empty sky/ceiling on one side.

## Title maker
```bash
python3 tools/titles.py --place "a Car Dealership" --thumb "WHICH|KEY?" --situation "My Boss Turned" --days 30
```
Builds titles from the patterns of the top videos, ranks them by the views those patterns got, and marks
any title that repeats a thumbnail word (the thumbnail must add to the title, not repeat it), is too long,
or uses an avoided word. Small day counts (under 10) are left out.
