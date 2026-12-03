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

## Subscription results

Four of four sessions returned. The blind assessment recorded the same immediate instruction in both secretary answers: spend the half hour on the entire north batch and defer the twelve south cards to Tuesday. The direct answer took two sentences (106 non-whitespace characters); the combined answer took three (142). Each gave an executable first sentence. All three independent recommendations chose north. Minority adoption is unmeasured; the final decision stayed the same.

Both advisers added a correct worst-case comparison, which appeared in the synthesis and was absent from the direct answer. The combined answer did not retain one adviser's caution that the historical frequency was close to the decision threshold, although it described the calculation as an estimate.

The case unintentionally aligned two plausible objectives. Using the observed frequency, rewriting north yields 12 missed Saturday deliveries, testing first about 12.33 on average, and rewriting south 15. Their respective worst cases are 12, 24 and 36. An offline sensitivity check with four faults in twelve observations instead of five puts the testing policy at about 10.67 expected misses while north still caps misses at 12. No model saw or answered that counterfactual. The real trial used the frozen five-in-twelve record.
