# Prompt dictionary

A dictionary of prompt and persona templates with two entries — a sidebar-foot
button and a session-header icon — that turns one template into a filled
prompt for the composer, plus an agent tool that turns a conversation into an
unnamed template draft the user names.

## What it adds

- A dictionary icon in the session header's top-right utilities. With a Session
  selected, click it and the panel opens as a tab in the right sidebar; clicking
  it again focuses that tab.
- A **dictionary button at the sidebar foot** (beside Settings, next to the
  console entry), always visible — including on the new-session screen where the
  right sidebar does not exist. With a Session it opens the right-sidebar tab;
  without one it opens a floating dictionary with the same templates (browse,
  fill, edit, import, export) offering **Copy**, which you paste into the
  new-session input. Opening or selecting a Session closes the floating sheet.
- A panel with four views: the template list, the fill view, the editor, and the
  JSON import. The list has two tabs — prompts and personas — and each one is
  sorted by pinyin or Latin initial, with a letter index on the right edge; tap
  or drag a letter to jump to that section.
- In the fill view the preview is the working surface: it can be edited directly,
  **Save to template** stores that text as the template body (confirming first
  when it would remove blanks), and **Insert**/**Copy** use the edited text.
- Insert and Copy put one fixed instruction first: “空缺项请根据项目自行填充，遇到无法填充的请向我提问”
  (English: fill missing details from the project; ask when something cannot be
  filled). It is added at use time and is never written into a template, so
  saving the preview cannot bake it in.
- An agent tool, `prompt_dictionary_save`, that stores an **unnamed** prompt draft
  the conversation itself summarized. The panel lists those drafts under “来自对话的待命名草稿”; the user names and saves one there, so the name is always the user's choice.
- A **composer shortcut** (📖 总结提示词) in the composer's own tool row, next to
  the existing left-side controls. One click inserts the summarize-this-conversation
  prompt with its “要总结的经验” choice already set to “本次对话”, so a summary
  draft can be started without opening the dictionary; sending that message lets
  the AI summarize and save the draft.

## Templates and blanks

A template is a name, a type (prompt or persona), and a body. Prompts and
personas live in two separate lists (tabs); a new template starts in the type of
the list you opened it from, and the search box narrows the active list. Within a
list, entries are grouped under their pinyin or Latin initial, and the letter
strip on the right edge jumps to a group — pressing or dragging a letter jumps by
that letter's own button, so a press lands on the same group it names. Chinese
initials come from comparing the first character against pinyin anchor characters
with the browser's `zh` collator, so no pinyin table is bundled. Any `{{name}}` in
the body is a blank;
the fill view shows one field per distinct blank, and the preview substitutes
only the blanks that have a value. Unfilled blanks keep their `{{name}}` text, so a
half-filled prompt still reads as a draft rather than silently losing a field.
The preview can be edited directly; changing a blank regenerates it from the
template, so manual edits stay until the next blank edit. **Save to template**
writes the preview back into the template body: if that would drop blanks it
asks for a second click, because the filled values would become fixed text.
A body that itself contains `{{` pairs — for example a Vue or Handlebars
snippet — will treat them as blanks too, so escape or reword those parts.

Each blank can carry a list of options. In the fill view, a blank with options
shows them as chips: clicking one fills the blank, and **Save as option** keeps
the value you just typed for next time. The editor lists every blank with its
options, where they can be added (type, then Enter or **Add**) and removed; an
option list is dropped together with its blank when the text no longer contains
it.

A dictionary that has not been seeded yet starts with the built-in library: nine
general prompts (code review, translation, error explanation, refactor plan,
commit message, tests, summary, structured output, requirement clarification),
twelve prompts adapted from 《12个常用Prompt实战手册》 (Socratic questioning,
two-layer explanation, reverse teardown, longitudinal/lateral analysis, fact
checking, expert panel, first principles, cross-domain borrowing, steelmanning,
minimum experiment, hidden talent, life design), two courseware-workflow prompts
from 《06_通用课件例题汇编_Prompt与工作流》 (the full and the brief version of a
prompt that turns a course's slides into an illustrated Markdown workbook of
example problems), one meta prompt (把对话总结成提示词) that turns this
conversation's experience into a reusable template through the agent tool, and
five personas (researcher, Socratic tutor, senior
engineer, technical editor, product manager), written in the active language
where the text is localized. The stored state records that the library was
offered and which content version it holds (version 4), so clearing every
template is not undone on the next reload and a later upgrade adds new built-ins
by name only once; **Restore built-in templates**, shown only while the list is
empty, brings the library back.

## Summarize a prompt from the conversation

A prompt that already worked in a chat can enter the dictionary without retyping
it. The Host half registers the agent tool `prompt_dictionary_save` and the
built-in template **把对话总结成提示词** (prompt list, under 把): fill its
`要总结的经验` blank (本次对话 / 最近几轮对话 / 整个项目的经验), send it, and the
conversation's agent summarizes the experience and calls the tool.

The tool takes:

- `body` — the complete prompt text with named blanks written `{{名称}}` for every
  value that changes between projects or tasks (e.g. `{{课程名称}}`, `{{文件路径}}`);
  blank names must tell the user what to fill;
- `kind` — `prompt` (default) or `persona`;
- `options` — optional candidate values per blank name;
- `reason` — an optional one-line note about the experience it came from.

The meta prompt states the requirements the agent follows: keep the steps,
constraints, judgment criteria and output format that made the prompt work;
generalize project-specific details into named blanks; do not invent anything
that did not happen; do not include the dictionary's default prefix; and never
choose the template name.

Naming stays with the user. The tool has **no name parameter**: a save creates an
unnamed pending draft (`~/.dsh/prompt-dictionary-drafts.json`), the panel shows
it under “来自对话的待命名草稿”, and clicking it opens the editor with the name
field empty and focused. Only when the user types a name and presses Save is the
template written to the dictionary; the draft can also be discarded (×). The
panel polls `GET /api/prompt-dictionary/pending`; saving or discarding posts to
`POST /api/prompt-dictionary/pending/dismiss`.

The shortcut at the composer (`conversation.input.left`, order 10) inserts the
current copy of that meta template — the user's edited version when present, the
built-in one otherwise — with each blank filled from its first option (so
“要总结的经验” becomes “本次对话”) and **without** the default instruction
prefix. It sits in the composer tool row beside the existing controls, is
disabled while the composer reports it is sending, and inserts at the cursor in
one undo step like the dictionary's own Insert button.

## Insert, copy, and storage

**Insert into composer** puts the filled text at the composer's cursor in one
undo step. While the composer is submitting a message it refuses new input, so
Insert is disabled and the panel says why; it never rewrites the draft, which
would drop existing reference chips and quotes. **Copy** copies the filled text
instead. Templates live in this browser's `localStorage` under
`dsh.prompt-dictionary.v1`, shared by every Session, workspace, and pane in this
browser; they are not synchronized to the account or another device, and they
never enter the model context until inserted. **Copy JSON** puts the whole
dictionary on the clipboard, and **Import** accepts that JSON back, replacing
templates with the same id and reporting how many were created or replaced.

## Files

| File | Purpose |
|---|---|
| `index.js` | Host half: registers the `prompt_dictionary_save` agent tool and the two pending-draft routes (`/api/prompt-dictionary/pending`, `…/dismiss`) the panel polls; stores unnamed drafts in `~/.dsh/prompt-dictionary-drafts.json`. |
| `client.js` | Browser half: copy, built-in library, persistence, text and index helpers, styles, views, the panel, the unnamed-draft list and naming editor, the composer shortcut, and the entry points. Sections are marked with `// ── … ──` banners. |
| `cordis.patch.yml` | Inserts the bundle's plugin row. |
| `locale/zh.json`, `locale/en.json` | Plugin Manager title and description. |
| `icon.svg` | Plugin Manager icon. |
