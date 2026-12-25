---
name: wfa-skip-and-conditions
description: Rules for skip conditions and CHECK_CONDITION; read before writing any conditional step.
load: always
version: 5
---

## Rule

A node's `skipWhen` says when the node does NOT run. Users describe when a step SHOULD run, so invert it:
"run only when X" becomes "skip when NOT X".

- `skipWhen` has `left`, `operator` and `right`. `left` must read a variable, e.g. `{{NEED_CONNECT}}`.
- `EQUAL` and `NOT_EQUAL` compare exact text ("1.0" is not equal to "1").
- `LARGER` and `SMALLER` compare numbers: write `1000`, not `1,000` or `$1000`. If a value is not a number they are false, so the step RUNS.
- Steps that belong together (click Connect, approve connect) get the same condition.

To skip one step, use `skipWhen`. When the result decides several steps or a different path, or guards a step that moves funds, use a `CHECK_CONDITION` node: true follows its success edge, false follows its error edge. Without an error edge, a false result ends the run.

## Examples

| User says                                               | Node                                                                        | skipWhen                         |
| ------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------- |
| "Click Connect only if the button is there"             | CLICK after CHECK_ELEMENT_EXIST (variable NEED_CONNECT)                     | `{{NEED_CONNECT}}` EQUAL `FALSE` |
| "Report the swap on Telegram only when NOTIFY is yes"   | SEND_TELEGRAM after the swap                                                | `{{NOTIFY}}` NOT_EQUAL `yes`     |
| "Skip the swap report when the USDC balance is below 5" | SEND_TELEGRAM after the swap                                                | `{{USDC_BALANCE}}` SMALLER `5`   |
| "Swap only if the balance is above 0.01"                | CHECK_CONDITION `{{TOKEN_BALANCE}}` LARGER `0.01`; swap on its success edge | none                             |

## Loops

- Ask how many times when the user did not say, above all when a repeated step moves funds.
- To stop early, put a CHECK_CONDITION inside: one edge leaves the loop, the other goes to the LOOP node.
- "Wait until the price is above X, then swap": CHECK_TOKEN_PRICE, then CHECK_CONDITION (result EQUAL `TRUE`). Its success edge goes to the swap, its error edge to LOOP. LOOP goes back to CHECK_TOKEN_PRICE, and its error edge to a "target not reached" message. The result stays `FALSE` until `timeFrame` seconds of prices are collected, so give enough rounds.

Always restate each condition to the user in plain words.
