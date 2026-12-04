# Lyrics requests are filed for the user, without a GitHub account

Most people looking for Sinhala lyrics have no GitHub account, so a lyrics request is sent from inside the app and a small hosted request service, holding a GitHub key for the corpus repo only, creates the issue for them. This gives the otherwise static app its first piece of server-side code and a secret to look after. The issues go to the corpus repo (s1n7ax/sinhala-songs-corpus), not this app's repo, because the corpus is where songs are added.

## Considered Options

- **Open GitHub's pre-filled "new issue" page and let the user press Submit.** Rejected: nothing new to host or secure, but everyone without a GitHub account is shut out.

## Consequences

- Anyone can post to a public issue list, so the service limits how many requests one device can send. Duplicates are allowed and closed by hand.
- Requests need the service to be deployed and its key to be valid; search and offline use do not depend on it.
