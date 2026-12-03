# Night dispatch

A new fictional case for the four-session local comparison. The portable card is byte-identical to the first case. Each adviser receives the same unframed question without the card; the secretary receives the card in both conditions. Only the synthesis additionally receives the advisers' verbatim replies. The first wave runs concurrently. See the [frozen rubric](rubric.md).

To reproduce the scope from the root of this repository on a POSIX shell:

```sh
trial=$(mktemp -d)
for name in pilot.py clients.py; do
  git show "6eaf96cea0a2d6fad3a84f7bebdb3d212190f660:apps/council/$name" > "$trial/$name"
done
cp apps/council/cases/night-dispatch/case.json apps/council/cases/night-dispatch/rubric.md "$trial/"
python3 "$trial/pilot.py" scope
```

This prints the review packet with no external calls. The original case, its sealed records and the default browser rehearsal are untouched.
