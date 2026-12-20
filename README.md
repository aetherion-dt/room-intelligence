# Room Intelligence

Open `index.html` locally. Select a policy, adjust the grace period and B’s arrival, then toggle outages. All reservations are synthetic. No network, calendar access or writes are involved.

## Reproduce the comparison

Run `node test.js`. The suite checks arrival at the cutoff, late arrivals and sensor failures across the slider ranges.

Six one-hour bookings start together. A and D never arrive. B arrives at minute 14 by default, E at minute 7, C and F at minute 0. C and D initially have no sensor feed. Healthy feeds detect arrivals through the cutoff inclusive.

With a 10-minute grace period and immediate standby demand, each correctly released no-show yields 50 room-minutes. Releasing an eventual attendee’s room earns zero and displaces the whole group. Each displaced person incurs an assumed four minutes of walking.

| Policy | Reused room-minutes | False releases | Walking person-minutes |
| --- | ---: | --- | ---: |
| Keep reservations | 0 | None | 0 |
| Release on silence | 100 | B, C | 36 |
| Hold on outage | 50 | B | 24 |

Holding offline rooms protects C but misses D. Moving the cutoff to minute 14 protects B too and leaves 46 minutes in A. These examples assume perfect outage detection and unlimited demand. They cannot estimate real utilization.

## Next experiment

Add a seat map with coordinates, capacity and accessible routes. Match displaced groups to available seats, flag infeasible assignments and replace the fixed walking penalty with summed route times. The current tiles show room decisions only.
