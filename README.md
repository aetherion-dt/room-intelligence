# Room Intelligence

Open `index.html` locally. Select a policy, adjust the grace period and B’s arrival, then toggle outages. All reservations are synthetic. No network, calendar access or writes are involved.

## Reproduce the comparison

Run `node test.js`. The suite checks arrival at the cutoff, late arrivals and sensor failures across the slider ranges.

Six one-hour bookings start together. A and D never arrive. B arrives at minute 14 by default, E at minute 7, C and F at minute 0. C and D initially have no sensor feed. Healthy feeds detect arrivals through the cutoff inclusive.

With a 10-minute grace period and immediate standby demand, each correctly released no-show yields 50 room-minutes. Releasing an eventual attendee’s room earns zero and displaces the whole group. Walking time sums the assigned routes at 1.2 m/s.

| Policy | Reused room-minutes | False releases | Walking person-minutes |
| --- | ---: | --- | ---: |
| Keep reservations | 0 | None | 0 |
| Release on silence | 100 | B, C | 7.90 |
| Hold on outage | 50 | B | 5.64 |

Holding offline rooms protects C but misses D. Moving the cutoff to minute 14 protects B too and leaves 46 minutes in A. These examples assume perfect outage detection and unlimited demand. They cannot estimate real utilization.

## Seating and routes

This synthetic floor uses metres. Each attendee walks 6 m from the room, follows the upper corridor to a connector at x = 0, 30 or 60, crosses 30 m, follows the lower corridor and walks 5 m to a seat. Closing the middle connector removes it from the search. The shortest of these routes minimizes distance on this floor. Expand a team to isolate its routes and inspect individual times.

Teams are processed by arrival time, breaking ties by room letter. Each takes the lowest total distance available within one row of six. Seats open in numerical order. The allocation is greedy and can leave a group without seats even when enough places remain across rows. Unassigned people are reported separately and excluded from walking totals. No congestion, waiting or measured building data is included.

## Browser checks

With default settings B covers 406 m across six routes. Close the centre to get 496 m. Select the time policy to get 729 m, then expand C to dim B. Set speed to 0.6 m/s for 20.25 person-minutes. Close all seats to see nine unassigned people. Repeat at a narrow viewport with touch controls.
