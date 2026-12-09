# Lyrics requests open a pre-filled GitHub issue; no service is run

A lyrics request is filled in inside the app, which then opens GitHub's "new issue" page in the corpus repo (s1n7ax/sinhala-songs-corpus) with everything already filled in; the user presses Submit there. The app stays a static site with no server code and no secret to look after. The cost is that only people with a GitHub account can finish a request, although most people looking for Sinhala lyrics have none. The issues go to the corpus repo, not this app's repo, because the corpus is where songs are added.

## Considered Options

- **A small hosted request service holding a GitHub key, so anyone can send a request without an account.** Rejected: the owner does not want to run or sign up for any service.
- **A Google Form or a free form-to-email service.** Rejected: requests would no longer be GitHub issues, and spam control would live only in the app.

## Consequences

- The `lyrics-request` label comes from an issue form in the corpus repo, because GitHub refuses the `labels` link parameter from anyone who cannot label issues. The corpus repo needs Issues turned on and that form added (see `docs/corpus/README.md`).
- GitHub's own account and spam rules stand in for a request limit. Duplicates are allowed and closed by hand.
- A link GitHub accepts is only about 6,000 characters long, so long lyrics are copied to the clipboard for the user to paste instead of travelling in the link.
