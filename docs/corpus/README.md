# Corpus repo setup for lyrics requests

The app's "Can't find your song? Request it" form opens GitHub's new-issue page in
[s1n7ax/sinhala-songs-corpus](https://github.com/s1n7ax/sinhala-songs-corpus) with the request filled in
(see [ADR 0003](../adr/0003-lyrics-requests-open-a-prefilled-github-issue.md)). That page only works once
the corpus repo is set up. Do these steps once, as the repo's owner:

1. **Turn on Issues.** The corpus repo is a fork, and forks start with Issues turned off. In the corpus
   repo, open **Settings → General → Features** and tick **Issues**.
2. **Create the label.** Open **Issues → Labels → New label** and create `lyrics-request`. GitHub only
   adds a form's labels that already exist in the repo.
3. **Add the issue form.** Copy [`lyrics-request.yml`](./lyrics-request.yml) to
   `.github/ISSUE_TEMPLATE/lyrics-request.yml` on the corpus repo's default branch. Keep the file name and
   the field ids (`song`, `artist`, `lyrics`): the app fills the form by them.
4. **Check it.** Signed in to GitHub, open
   <https://github.com/s1n7ax/sinhala-songs-corpus/issues/new?template=lyrics-request.yml&title=Lyrics+request%3A+Test&song=Test>.
   The form shows with Song filled in. Submit it and check that the issue has the `lyrics-request` label.
   Close the test issue.

The form adds the `lyrics-request` label for everyone who submits it. The app cannot use GitHub's
`labels` link parameter instead: GitHub answers it with a 404 for anyone who may not label issues.
