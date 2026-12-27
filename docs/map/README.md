# Map of what a person can do here

Notes for whoever changes or reviews the product, not orders that outrank a brief.

## Areas
One file per area beside this one (`docs/map/<area>.md`), so that changes made side by side rarely touch the same lines. List them here in the order to walk the whole product, the first visit first.

None yet. Add an area when a change makes something a person can do.

## How to write an entry
An area file holds a few short entries, each under a heading saying what the person can do, with these four questions:

```markdown
## <What the person does>
- What is there?
- How does the person get to it?
- How to try it with Playwright? (the address, what to press by its name, what must then show)
- What easily goes wrong? (cancel, empty, error, still there after a reload)
```

Change the entry in the same change that alters the product. Remove entries and files for what is gone.
