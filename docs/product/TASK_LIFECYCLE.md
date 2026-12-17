# C0rva Task Lifecycle (Product View)

| | |
|---|---|
| Status | M0b draft — proposed, pending owner approval |
| Date | 2026-10-14 |
| Audience | Product, design and engineering |
| Technical definition | [TASK_ARCHITECTURE](../architecture/TASK_ARCHITECTURE.md) |

This describes **what the user experiences** as a task moves through C0rva. The technical state machine is richer; the user sees a small set of understandable states and clear moments where they are in control.

---

## 1. Experience principles

1. **Always say what is happening.** The user can see the current state, the plan and recent steps at a glance.
2. **Never surprise.** Anything consequential is explained before it happens, in plain language, with exact details.
3. **Ask rarely, ask well.** Prompts are for consequential decisions. A good plan and narrow grants keep interruptions few.
4. **Stay interruptible.** Stop and pause are always one action away, including by global shortcut.
5. **Honest results.** The final message states what was done, what was checked, what changed, and what was not done.
6. **Corva is calm.** Short, clear, no theatrics.

## 2. States the user sees

| User-facing state | Internal | What the user sees |
|---|---|---|
| **Received** | Requested | The request echoed back; Corva acknowledges |
| **Understanding** | Understanding | "Here is what I think you want" (the Brief); clarifying questions if needed |
| **Planning** | Planning | A short plan the user can read (steps in plain language, what each will touch) |
| **Needs you** | Waiting(user_input, plan_approval, step_approval, os_permission) | A clear card: what is needed, why, the exact details, and the choices |
| **Queued** | Ready | Waiting for a resource or slot |
| **Working** | Running | Current step, progress, recent actions; live output where relevant |
| **Paused** | Waiting(paused) | Stopped at a safe point; resume available |
| **Checking** | Verifying | "Checking the result" — what is being checked |
| **Done** | Succeeded | Summary of results and evidence; undo options where applicable |
| **Partly done** | PartiallySucceeded | What worked, what did not, what remains, suggested next steps |
| **Couldn't finish** | Failed | Why, what state things are in, options |
| **Cancelled** | Cancelled | What was stopped and what had already changed |

## 3. The moments of user control

| Moment | What happens | User choices |
|---|---|---|
| **Clarification** | Corva asks only what it cannot reasonably infer or recall | Answer, skip, cancel |
| **Plan review** | Shown when the task is large, risky, or the user prefers it | Approve, edit, cancel |
| **Permission request** | A scope the task needs but does not have ("Write to ~/Developer/cleaning-site") | Allow once / for this task / always for this folder / deny |
| **Action approval** | A specific consequential action with exact details, reversibility and where data goes | Approve once / this task (when safe) / deny / deny and stop |
| **OS permission needed** | A macOS/Windows/Linux permission C0rva cannot grant itself | Guided steps; task waits |
| **Unexpected situation** | Loops, budget limits, repeated failure, ambiguous state | Continue with limits, change approach, stop |
| **Acceptance** | For subjective work (a website, a draft) | Accept, ask for changes |

## 4. What an approval looks like (content)

- **What:** "Move 14 files (212 MB) to the Trash" with the list and the folder.
- **Why:** Corva's one-line reason, clearly attributed to Corva.
- **Risk and reversibility:** "Can be restored from the Trash."
- **Data:** "Nothing leaves this computer." or "This text will be sent to <provider>."
- **Provenance:** "This web address came from a page I read." (when relevant)
- **Decision options** and an expiry.

Everything in this card is generated from the action's structured details, not from free model text.

## 5. Foreground and background

- **Foreground tasks** are what the user is actively watching; they can use interactive tools like the mouse and keyboard when granted.
- **Background tasks** run without taking over the screen. If they need approval, a notification appears and the task waits; it does not proceed on its own.
- The UI shows all tasks in one list with their state, and the user can open any task's detail view.

## 6. Interruptions and stopping

- **Stop** is always available; the task shows "Stopping…" and then reports what was done up to that point.
- **Global shortcut** immediately halts computer control and cancels active work.
- **Pause** halts at the next safe point.
- Closing the window does not necessarily stop background tasks; the user is told which tasks will keep running.

## 7. After the task

The **Report** (see [VERIFICATION_AND_RECOVERY](../architecture/VERIFICATION_AND_RECOVERY.md) §6) is part of the task record:
- What was asked and what Corva understood.
- What was done, in order.
- What was checked and how strongly ("verified by reading the file back" vs "reported by the tool, not independently confirmed").
- What changed on the computer, with **undo** where available.
- What was not done and why.
- Which memories (if any) influenced the task, and any suggested memories awaiting confirmation.

The user can open "Why?" for any step to see the decision and approval trail (explanation view built from the audit events).

## 8. Failure and recovery as the user sees it

| Situation | Corva behaviour |
|---|---|
| Temporary problem | Retries quietly within limits; mentions it in the report |
| Different approach needed | Says "That didn't work; trying another way" and shows the revised plan if it widens scope |
| Needs a decision | Waits with a clear question |
| Something may or may not have happened (crash) | Says so plainly and checks, rather than assuming |
| Not allowed | Explains which rule applies and offers a permitted alternative |
| Cannot verify | Says it could not confirm and asks the user to check where appropriate |

## 9. Voice interactions

Voice is another way to *submit and converse*; it follows the same lifecycle. Push-to-talk is explicit and visible. Spoken requests become tasks; approvals for consequential actions are made on screen, not by voice. Corva may speak progress and results briefly.

## 10. Not in this version

Scheduled routines, wake word, cross-device approval, shared tasks and team workspaces.
