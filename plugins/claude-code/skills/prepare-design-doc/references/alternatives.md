# Alternative designs

Do the interview once, then let one subagent work out each design.

1. **Choose the directions**, one for each design the user asked for. They
   differ in substance (which module the work lands in, where an aggregate
   ends, a new block or an extended one, a call or an event), not in wording.
   When there are fewer real directions than asked for, say so. Show them to
   the user, the one you recommend first.
2. **Launch one general-purpose subagent for each**, all in one message, with
   this brief. Fill in every `<…>` with literal values and absolute paths.

   > Prepare one of <N> alternative Noesis design documents for the change
   > `<change id>`. Read `<plugin root>/skills/prepare-design-doc/SKILL.md` and
   > `<plugin root>/skills/shared/modelling.md`, and follow steps 3 to 7, with
   > `<plugin root>` for `${CLAUDE_PLUGIN_ROOT}`.
   >
   > - Direction: <what this design chooses and what it trades>
   > - Directions of the others, not yours: <one line each>
   > - Settled in the interview: <problems, decisions, actors, processes,
   >   rules and examples, in full>. Add these problems and decisions even when
   >   the model has them already: another option may have saved them first.
   > - Baseline: system model `<id>`. Do not scan. Stop if the newest is
   >   another one.
   > - Name: `<name> — option <n>: <direction in a few words>`. Working file:
   >   `<scratch directory>/design-doc-<n>.json`; write no other file.
   > - You cannot reach the user: skip the questions and the outline, decide in
   >   the spirit of your direction and report it as an assumption. Leave the
   >   design buffer alone.
   >
   > Answer with the id, what the design does in three to five lines, the module
   > dependencies it adds and removes, its trade-offs and your assumptions.

3. **Compare**: a table of the designs with id, direction, size and module
   dependencies, then the trade-offs of each and the one you would pick, and
   why. Name a design that failed and offer to run it again.
4. Clear what was taken up from the design buffer once the user has picked one.
