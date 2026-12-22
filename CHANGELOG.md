# signum-sandbox

## 0.4.0

### Minor Changes

- a node without an event socket is checked too, instead of being polled unchecked
- the event socket checks the node is the mock chain each time it connects
- the sandbox refuses any node that is not its local mock chain
- mock network gate plan

## 0.3.1

### Patch Changes

- chain feed no longer floods a syncing node with getBlocks requests

## 0.3.0

### Minor Changes

- Introduced Contract List
- Introduced Contracts Inspector
- watched account is called by its name, or by its address, never by its numeric id
- an incoming transaction names who sent it, not the account it arrived at
- /console?watch=<address> opens the console watching that account
- a contract has a page of its own, refreshed with every block
- the sandbox can tell which ids it knows and which parties are contracts

## 0.2.2

### Patch Changes

- the transaction list reaches past empty blocks, so the latest transactions always show
- a search for a transaction, block or account finds it anywhere on the chain, and opens it
- turning a page no longer flickers

## 0.2.1

### Patch Changes

- the sandbox starts in the background, and says when it answers

## 0.2.0

### Minor Changes

- Windows installs with one line too, and gets the launcher's commands
- a published checksum is found behind GitHub's redirect

## 0.1.1

### Patch Changes

- a page older than the installed sandbox says so, and offers the reload
- a release publishes its checksum, and the installer checks it

## 0.1.0

### Minor Changes

- Smart Contract (SC) Accounts
- Arguments Form in Send Dialog for SCs
- Copy Tx ID

## 0.0.2

### Patch Changes

- Update README.md
- a slot for the video, and a haiku that is already there
- an account can wear one of three faces
- three identicons behind one cycling button
- 0.0.1 is out, the pipeline did every step of it
