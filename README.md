# Room Intelligence

[Compare bookings with recorded use](https://labs.atrn.ai/demo/room-intelligence/?lang=en#bookingAudit) in eight lecture halls at Umeå University. Switch from available hours to booked hours. In room S2 the same undetected period accounts for 28% of available time and 35% of booked time.

![Booked and unbooked time split by recorded motion in eight lecture halls](docs/booking-coverage.png)

**Watch in 30 seconds:** [Seven people, four chairs. Can we keep the meeting at nine?](https://www.youtube.com/shorts/v3WGZkAIyec) · [한국어](https://www.youtube.com/shorts/dXYvxSlRKUs) · [日本語](https://www.youtube.com/shorts/fG1Oy0pfItE)

Select a segment of the ring to highlight that category in every hall. Select a row to inspect its breakdown.

### Follow one simulated booking

Open the [booking timeline](https://labs.atrn.ai/demo/room-intelligence/?lang=en#journey). The six rows summarize the full hour. The dashed line and the readout below them show the selected minute. Choose a room, move the slider with the arrow keys or jump to a booking event. A dash means that event does not occur. Moving the cursor does not change the rule, the team's arrival time or the separate walking replay.

With the default ten-minute wait, select B. At 09:09 the team is still due. At 09:10 the waiting team takes the room. At 09:14 the original team arrives and discovers it has lost the room. Increase the wait to 14 minutes and the arrival counts before the decision. In A no one arrives, so the default rule recovers 50 minutes by 10:00. In C a simulated arrival and an unknown sensor reading can coexist. These individual events come only from the simulation.

Run `node test.js` to check the minute boundaries, including a team already inside when a failed sensor triggers a timed release.

[Replay a seating change in six simulated rooms](https://labs.atrn.ai/demo/room-intelligence/?lang=en#space). Choose **Play route** and switch between the plan and 3D at the same elapsed time. Counts show how many people share a path before they split up. The simulation uses its own floor layout and runs at 8× speed. Sound is off by default.

![Six people leaving room B in two groups on their way to available seats](docs/seat-routes.png)

### What the booking data can establish

[Azizi et al., Building and Environment, Fig. 5](https://pmc.ncbi.nlm.nih.gov/articles/PMC7531345/#fig5) report actual booking data paired with ten-minute motion sensor readings. The display recalculates time shares from the rounded values. It weights each room equally before dividing by the selected time base. A still person can go undetected. The published shares cannot establish individual arrival times, missed appointments or false releases.

For a local check, use two UTF-8 CSVs covering the same rooms and period, up to 2 MB per file. Use anonymous room codes (R followed by one to six digits), one interval per line, no extra columns or quotes, and ISO timestamps with a numeric offset or Z. The example below is synthetic.

```csv
room,start,end
R1,2025-01-01T09:00+09:00,2025-01-01T10:00+09:00
```

```csv
room,entered,exited
R1,2025-01-01T09:17+09:00,2025-01-01T09:59+09:00
```

At a 15-minute wait this example shows a late visit with 42 minutes of overlap. At 20 minutes it is within the wait. Each interval includes its start and excludes its end. Visits in the same room are merged before scoring. Overlapping bookings are rejected. Unmatched bookings stay unknown. Room-level overlap does not identify who used the room. Files are read in the browser and no reservation is changed.

[Review long bookings](https://labs.atrn.ai/demo/room-intelligence/?lang=en#longMeetings) in a measured occupancy replay. Change the appointment length and compare the exposure to later arrivals with vacant time available. [Data and evaluation](FIELD.md)

![An hour-long booking with a ten-minute review window and the remaining forty minutes protected](docs/protected-window.png)

[Try fixed waiting times](https://labs.atrn.ai/demo/room-intelligence/?lang=en#fieldStudy) on simulated bookings over measured office use. Compare incorrect releases and later arrivals.

[Find a room](https://labs.atrn.ai/demo/room-intelligence/visitor.html) · [Policy simulator](https://labs.atrn.ai/demo/room-intelligence/) · [한국어](https://labs.atrn.ai/ko/room-intelligence/) · [日本語](https://labs.atrn.ai/ja/room-intelligence/)

[Compare three evenings](https://labs.atrn.ai/demo/room-intelligence/?lang=en#evenings) in the same office. The headcounts are recorded, the bookings are simulated. Try a 19-minute wait instead of 10 minutes. Check both the time recovered and the mistaken releases on each date before choosing a rule.

![Three evening windows showing confirmed vacant time and mistaken releases by date](docs/evenings.png)

Choose a meeting duration and move the time slider. Each bar counts the rooms available for the full meeting starting at that five-minute mark. The same comparison is available in the [campus room finder](https://labs.atrn.ai/demo/room-intelligence/campus/visitor.html). Both schedules are synthetic.

![Interactive room schedule and suggested meeting space](docs/guided.png)

[Check three bookings in 3D](https://labs.atrn.ai/demo/room-intelligence/campus/twin/). At 10:12, three of 12 simulated bookings need a look. R78 has been empty for 12 minutes and can be released. R1 lost its sensor at 10:05, and R52 hears a device although it counts nobody, so both bookings stay. **Visit (simulated)** shows what was behind the signal: four people in R1, only a device in R52. After a visit the ten minutes start again. Moving the clock back takes back later steps.

Open **Try another situation** to change the head count, the Bluetooth devices or the four ceiling receivers of the selected room. Silence the receivers and restore them at 10:10, and the booking can be released at 10:20 at the earliest. Every signal here is simulated and no live reservation is touched.

![Three rooms to check beside a 3D floor plan. R1 is selected, its sensor is lost and the booking stays.](docs/inspection.png)

**Same time on other days** locates the selected reading within the distribution of the other six dates at that quarter hour. At least three valid comparison dates are required. A week of observations cannot establish a fault.

**Largest 1 h change** jumps to the end of the largest absolute net change within the selected date and highlights the hour. All five consecutive quarter-hour means must exist. The earliest tie wins. No jump is offered for flat or incomplete series. This does not diagnose a fault.

The hourly change compares two quarter-hour averages exactly one hour apart, including across midnight when available. Daily range shows the observation between that day’s recorded minimum and maximum. Gaps stay missing. Humidity changes use percentage points.

In **A week at a glance**, select any two-hour cell to jump to the highest observed quarter-hour mean. Color intensity uses the selected variable’s weekly range. Stripes indicate incomplete sampling. A cell with no samples is unavailable.

Choose **Compare dates** in the sensor replay and set a reference day. The mean difference uses only 15-minute intervals where both dates have a reading. **Largest gap** jumps to the greatest absolute difference. A missing pair is excluded. The chart uses a dashed line or hollow points for the reference. Differences in relative humidity are in percentage points.

[Explore the TalTech meeting room model](https://labs.atrn.ai/demo/room-intelligence/campus/twin/) and open **Recorded CO₂**. **TalTech sensor replay** at the end of the tab compares a week of temperature, humidity, CO₂ and particulate measurements in 15-minute steps. Follow the link below the chart to carry the selected interval into the 3D operations model. The [sensor data](campus/twin/SOURCES.md) has no verified match to an individual meeting room. The reservation model stays independent.

Open [visitor.html](visitor.html) and press **자동 시연** to replay a search for a meeting room. Adjust party size, equipment or start time, then select a row to inspect a conflict. The recommendation minimizes spare seats among eligible rooms. Confirmation rechecks availability against the current tab. Bookings, check-in, route guidance and operator actions are simulations. The browser tab keeps the simulated day, so the [five role views](campus/visitor.html) show the same booking. Choose **처음으로** to start the day again.

**Compare free rooms** in [the booking view](visitor.html?lang=en#find). On a fresh day at 09:00, keep three people and 30 minutes. Compare D with F, then choose F to swap the highlighted routes without booking. D is 16 m from the lobby and F is 56 m. At an assumed 1.2 m/s, the group spends 0.67 versus 2.33 person-minutes walking one way. Spare capacity is 30 versus 210 seat-minutes (unused seats × booking duration). These figures describe a synthetic layout and scheduled capacity. They do not measure occupancy or financial savings.

Book F and propose moving to B at the same time. A conflict blocks confirmation. Select D to compare the current and proposed rooms before confirming. Run `node visitor-test.js` to check these values, a detour and an unreachable door. A missing route has no walking estimate.

**Walk to a booking.** Book D in the same [visitor demo](visitor.html?lang=en#find) on a fresh day and open **3D room visit** under **My bookings**. Follow the orange marker from the lobby via the junction (8 m) to the door (16 m). Back retraces a leg. At the door, check in explicitly, then end the meeting. Closing the guide keeps the booking state but resets an unfinished walk. For a future booking, advancing to its start changes the simulated time for the entire tab. Walking itself does not advance the clock or track a device. Reduced motion skips interpolation. A floor plan replaces the scene when WebGL is unavailable.

<img src="docs/booking-visit.png" width="360" alt="A simulated walk from the lobby to booked room D">

**Compare arrival outcomes.** In the guide, switch from **Now** to **Late arrival** or **Release**. A 09:00–09:30 booking with a ten-minute grace period has 20 minutes left at 09:10. The guest can use that time if still booked. Staff could return it to inventory only after confirming vacancy. The preview checks the existing signal at the later of the review threshold and the current clock, holding the signal constant. Unknown or occupied signals block release. No preview changes time or bookings. Moving resets the preview to Now.

Optional browser regression: run `python3 visitor-walk-test.py` with Playwright for Python and a local Chrome installation. It opens the local page offline at three viewport sizes in Korean, English and Japanese.

To inspect public UK committee schedules separately, run `python3 reference.py` with Python 3.10+ and time zone data, open the printed loopback URL and choose **공개 일정 조회**. This optional read-only tool caches results for 15 minutes. It requests up to 100 oral evidence events from the past 14 through the next 30 days. Times use London local time. A missing event does not imply an available room. These records do not alter the simulated schedule.

Contains Parliamentary information licensed under the [Open Parliament Licence v3.0](https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/). [Committees API](https://committees-api.parliament.uk/). The software is MIT licensed. Run `node visitor-test.js` to exercise reservations and occupancy checks.

## Test a release rule on one recorded day

Open **실측 하루** in the [policy simulator](index.html#measured). It takes the people counted in one office on 23 December 2017 and the estimate made from its light sensors, and assumes the room was booked in back-to-back slots of 30 or 60 minutes. A booking is released when the estimate stays at zero until the wait is over. The release was wrong if somebody arrived before the slot ended.

| 30-minute bookings, hold on outage | Right releases | Wrong releases | Minutes won back |
| --- | ---: | ---: | ---: |
| Wait 5 minutes | 10 | 2 | 206 |
| Wait 10 minutes | 9 | 2 | 159 |
| Wait 15 minutes | 9 | 2 | 114 |
| Wait 16 minutes | 9 | 1 | 105 |
| Wait 20 minutes | 7 | 1 | 60 |

![Release wait of 10 minutes on the recorded day, with two wrong releases marked](docs/measured.png)

The two mistakes at 10 minutes are the 11:30 slot, whose first person came at 11:49, and the 15:00 slot, whose first person came at 15:26. Gaps of more than 60 seconds in the record stay unknown and are never read as an empty room. **센서가 1시간 멈췄다고 가정** silences the sensor for an hour of your choice. From 12:00 to 13:00, holding keeps the two affected bookings, while releasing on silence raises the wrong releases to four.

The booking lengths are assumed, because the record has no reservations. One room on one day cannot set a rule for other rooms. The counts come from [Room Occupancy Estimation](https://doi.org/10.24432/C5P605) by Singh and Chaudhari, CC BY 4.0. `measured-day.js` is written by `export-day.js` in [Occupancy Engine](https://github.com/aetherion-dt/occupancy-engine), and `node measured.test.js` checks the figures above.

### Compare the same hours on three dates

In the recorded-day panel, **Does the rule hold on other days?** compares 16:00–21:00 on 23 and 25 December 2017 and 10 January 2018. All three dates use the same room, light model trained on 22 December, assumed booking length and simulated outage. The counts come from [Singh & Chaudhari, Room Occupancy Estimation](https://doi.org/10.24432/C5P605) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Occupancy Engine’s `export-evenings.js` converts the CSV to intervals in `measured-evenings.js`. A gap longer than 60 seconds earns no recovered time.

With 30-minute slots, **Hold on outage** and no added outage, extending the wait from 10 to 19 minutes moves the combined results from two wrong releases to one, and from 321 minutes recovered to 136. The control offers the shortest longer wait through 25 minutes that reduces mistakes without raising them on any date. This small replay cannot establish a building-wide policy.

### Compare two waiting times

[Open the six-room example](https://labs.atrn.ai/demo/room-intelligence/?lang=en). Select **Pin this wait** at 10 minutes and drag to 14. The available time recovered drops from 50 to 46 minutes, while the single mistaken release disappears. Choose **Restore 10 min** to return. Both rows use the same rule and inputs. Switching rule or dataset clears the reference. These results apply to the simulated bookings only.

![The ten-minute wait compared with a fourteen-minute wait](docs/release-window.png)

## Compare release policies on six simulated rooms

**When should a workplace team release an apparently empty meeting room?** A late arrival and a failed occupancy sensor can both look like a no-show. This research preview helps facilities managers and workplace planners compare three room release policies.

The simulation follows each mistaken release through seat allocation and shortest-path routing. Compare recovered room time with the number of people left without seats and the time everyone spends walking. Use the synthetic layouts or trace corridors on a local floor plan.

![Synthetic office floor plan showing six people from B routed to seats 7–12 in green and three from C to seats 2–4 in orange around two blocked areas.](docs/room-routes.png)

**Reading the map.** At minute 10, B is four minutes away and C is already occupied but offline. Releasing both rooms sends nine people walking a combined 569 m. Holding rooms with failed sensors spares C’s team 163 m of walking, but also keeps the empty room D reserved.

## [BLE lighting receivers](https://labs.atrn.ai/demo/room-intelligence/campus/twin/)

Open **Try another situation**, keep *Booked, nobody came* and set the four receivers to *1 reports late*. A missing report blocks the release even when the separate head count is zero. Restore the receivers and compare with *Empty, a phone left behind*.

The [shared adapter](https://github.com/aetherion-dt/building-gym/blob/main/lighting/ble.js) runs offline. This demo does not scan phones, connect to live equipment or send commands. Receiver observations are independent of person counts. Run `node campus/twin/ble-test.js` to check reporting gaps, duplicate records and conflicting observations.

## [What if a CO₂ reading arrives late?](https://labs.atrn.ai/demo/room-intelligence/campus/twin/?hour=8#archive)

Choose how late the readings are. The four readings taken from 08:00 to 08:59 on 2025-03-22 average 1062 ppm, above the 950 ppm limit of this demo. With 15 minutes of delay three of them arrive before the 09:00 decision and it stays the same (982 ppm). With 30 minutes only 699 and 997 ppm arrive, their mean is 848 ppm and the decision changes. With 45 minutes a single reading is too few to decide.

![Four readings taken before 09:00. With a 30-minute delay two of them arrive after the decision, which changes from more ventilation to none.](docs/co2-replay.png)

The same delay applied to every hour of the seven recorded days:

| Assumed delay | Readings needed | Same decision | Changed | No decision |
| --- | ---: | ---: | ---: | ---: |
| 15 min | 2 or 3 | 168 h | 0 h | 0 h |
| 30 min | 2 | 167 h | 1 h | 0 h |
| 30 min | 3 | 0 h | 0 h | 168 h |
| 45 min | 2 or 3 | 0 h | 0 h | 168 h |

Asking for three readings removes the wrong decision, but nothing can be decided while the delay lasts. The readings are measured. The delay and the ventilation decision are assumptions, and one week from one sensor does not describe other buildings. Run `node campus/twin/late.test.js` to repeat the count.

Before playback, the demo checks for one positive, finite reading in each of the 96 quarter-hour intervals of the day. If that fails, playback stops and the page lists missing or repeated intervals, timestamps out of order, malformed rows and invalid concentrations. This structural check does not verify sensor accuracy.

**Only 08:00–09:59 affected** compares one day under three conditions: as recorded, two hours missing, two hours 30 minutes late. The decision differs in two hours and three comparisons. The first boost comes at 08:00, 10:00 and 09:00. The lists below the tables name every hour with a different decision, every hour that decided on fewer readings, and every hour where one more late reading would matter. At 21:00 the recorded mean is 952 ppm, and leaving out either 974 or 959 ppm brings it below the limit.

**How the hour was calculated** separates recorded timestamps from assumed arrival times and adds late readings in the order they would arrive. At 09:00:20 the 1250 ppm reading raises the mean from 848 to 982 ppm. The original decision, the totals and the next hour stay as they were. A common sensor offset can be tried on the whole day: at ±25 ppm the 21:00 mean spans 927–977 ppm and the simulated boost lasts 13 to 14 hours. These offsets are not a sensor specification.

[Data credit and assumptions](campus/twin/NOTICE.md). The archived measurements and their visualization are adapted under CC BY 4.0. Run `node campus/twin/replay.test.js` from the repository root.

## [Explore the TalTech meeting room twin](https://labs.atrn.ai/demo/room-intelligence/campus/twin/)

Look into one of 12 simulated meeting rooms, one floor or all four floors with 115 mapped spaces. Compare a meeting, a no-show, a crowded room, a device left behind and a sensor outage. The device count is never treated as a head count. Run `node campus/twin/judge.test.js` to check the reasons for keeping or releasing a booking.

[![Four floors of the TalTech building with the three rooms to check marked](docs/twin.jpg)](https://labs.atrn.ai/demo/room-intelligence/campus/twin/)

The room polygons and hourly CO₂ baseline are adapted from SmartlivingEPC under CC BY 4.0. [Attribution and modifications](campus/twin/NOTICE.md). The 600-room campus is a separate synthetic booking example. The twin has no live sensors, calendar connections or hardware commands. The air model and lighting outputs illustrate rules and cannot validate ventilation performance.

For demand planning, open **Demand forecast** and import [aggregate counts](campus/twin/example.csv) for five consecutive occurrences of the selected weekday, oldest first. The nine columns count reserved rooms at each hour from 09 to 17 in a 12-room inventory. The weighted mean uses weights 1 through 5. The error compares a four-week fit to the fifth week. Data stays in the tab. Run `node campus/twin-test.js` to test the rules.

## [Search 600 meeting rooms](https://labs.atrn.ai/demo/room-intelligence/campus/campus.html?role=staff)

Filter by tower, time and group size. Check availability across 600 simulated meeting rooms. A selection does not reserve a real space.

This interactive example uses simulated operations. It sends no commands to building equipment. · 회의실 600개 검색

[Open the manager view](https://labs.atrn.ai/demo/room-intelligence/campus/campus.html?role=desk). Select a floor, then choose a start time in 15-minute steps. Each strip counts rooms that can accommodate the entire requested duration. The floor layout is illustrative. The daily booking rate measures booked room-minutes from 09:00 to 18:00 for matching rooms, independent of physical presence.

In the staff view, select a room to reserve it. Expand your reservations to cancel with confirmation or restore the last cancellation if the time is still available. Reloading or switching roles starts a new simulation. No calendar or live sensor is connected.

[![Search 600 meeting rooms](docs/campus.jpg)](https://labs.atrn.ai/demo/room-intelligence/campus/campus.html?role=staff)

## Quick start

1. Open [the interactive demo](index.html) from your local copy in a browser with JavaScript enabled. Keep the other files of this repository beside it. No installation or server is required. All reservations are synthetic. The demo works offline and does not read or modify calendars.
2. The Korean interface starts on **장애 시 보류** (hold on outage). Select **시간 기준** (release on silence) to reproduce the screenshot. Select B or C on the map to inspect its route. Individual walking times are under **대체 좌석과 통로**.
3. Switch back to **장애 시 보류** and raise **해제 유예 시간** (grace period) to 14 minutes. Watch B’s routes disappear as the team arrives exactly at the cutoff. Reset the grace period to 10 minutes for the comparison below.

## Compare release policies under a false-release limit

In the [local policy simulator](index.html), open **비용과 추천** and set **잘못 취소한 예약의 허용 한도(건)** to the maximum number of mistaken releases among the six synthetic bookings. The preview compares the current result with the best eligible result across three policies and every whole-minute grace period from 5 to 25. Ties favor fewer mistakes, then fewer displaced people, then holding offline rooms. Seating and walking costs are evaluated separately. Select **추천 적용** to try the policy and **되돌리기** to restore the previous policy and grace period.

With the default outage and 14-minute arrival, a zero-error limit recovers 46 room-minutes. Allowing one mistake recovers 92 room-minutes but displaces three people from C. These comparisons use known simulated arrivals. They cannot guarantee future performance.

### Weigh recovered time against displacement

The **비용과 추천** table compares all policies at the current grace period. Change the value of a recovered room-minute, interruption time per displaced person and extra wait per unassigned person. One person-minute costs one point. Subtract interruption, assigned walking time and unassigned waiting costs from recovery value to get the net score.

At the default 10-minute cutoff, releasing on silence recovers 100 room-minutes and displaces nine people. With one point per room-minute, five minutes of disruption per person and 7.90 total walking minutes, the net score is 47.10. Raising disruption to 15 minutes makes it −42.90. These illustrative weights are local to the session and do not change the time-based recommendation or saved settings.

The selected policy’s break-even rate divides total displacement cost by recovered room-minutes. The panel checks the false-release limit first, then finds the lowest available rate that covers costs using unrounded values. With default settings one false release exceeds the zero-error limit. Allowing one makes 1 point per room-minute the lowest qualifying option. Zero recovered time has no defined rate. The separate recommendation still maximizes recovered time within the limit.

### Prioritize room reviews

The **우선 점검** list uses the selected policy and known synthetic arrivals. It puts displaced teams without seats first, followed by other false releases, offline sensors and unused bookings that were kept. Within each tier, larger unassigned groups and higher modeled costs come first. A room appears once even if it has several issues.

Expand a room to inspect the effect on all six rooms without applying changes. With the default settings, extending the grace period to 14 minutes protects B and reduces recovery from 50 to 46 room-minutes. The sensor repair preview restores both C and D together. Each preview is independent and does not predict actual arrivals or change reservations.

Each preview reruns seat allocation and walking routes with the current layout, closures, capacity and speed. Compare unassigned people, total false-release cost and net points before and after the action. The signed change uses unrounded scores. At default weights the B adjustment eliminates one false release and cuts cost from 35.64 to 0 points, raising net value from 14.36 to 46 despite recovering four fewer room-minutes. These are synthetic scores for comparing scenarios.

### Compare individual rooms

In **방별 비교**, select **결과가 다른 방만** to hide rooms with identical outcomes across the three policies. Under the default outage, releasing on silence recovers 50 room-minutes in D but displaces three people in C (−17.26 points). Holding offline rooms preserves both reservations. Costs follow the displaced team’s original room, including any unassigned people. Totals use unrounded values, so displayed scores may differ slightly due to rounding.

## Reproduce the comparison

From the repository root, run `node test.js` with a recent Node.js runtime. No package installation is needed. `node page.test.js` checks that every control the scripts use exists in the pages and that each text has its English and Japanese version. The suite checks arrival at the cutoff, late arrivals and sensor failures across the slider ranges.

Start with 12 seats open, the middle connector open and the outage toggle on. Six one-hour bookings start together. A and D never arrive. B arrives at minute 14 by default, E at minute 7, C and F at minute 0. C and D initially have no sensor feed. Healthy feeds detect arrivals through the cutoff inclusive.

With a 10-minute grace period and immediate standby demand, each correctly released no-show yields 50 room-minutes. Releasing an eventual attendee’s room earns zero and displaces the whole group. Walking time sums the assigned routes at 1.2 m/s.

| Policy | Reused room-minutes | False releases | Walking person-minutes |
| --- | ---: | --- | ---: |
| Keep reservations | 0 | None | 0 |
| Release on silence | 100 | B, C | 7.90 |
| Hold on outage | 50 | B | 5.64 |

Holding offline rooms protects C but misses D. Moving the cutoff to minute 14 protects B too and leaves 46 minutes in A. These examples assume perfect outage detection and unlimited demand. They cannot estimate real utilization.

## Default seating and routes

This synthetic floor uses metres. Each attendee walks 6 m from the room, follows the upper corridor to a connector at x = 0, 30 or 60, crosses 30 m, follows the lower corridor and walks 5 m to a seat. Closing the middle connector removes it from the search. The shortest of these routes minimizes distance on this floor. Expand a team to isolate its routes and inspect individual times.

Teams are processed by arrival time, breaking ties by room letter. Each takes the lowest total distance available within one row of six. Seats open in numerical order. The allocation is greedy and can leave a group without seats even when enough places remain across rows. Unassigned people are reported separately and excluded from walking totals. No congestion, waiting or measured building data is included.

## Verification results

The local test suite passed. It compared policy outcomes for all 651 grace-period and arrival pairs with outages enabled and disabled. A separate stress case checked seat uniqueness, route lengths and displaced headcounts at every capacity from 0 to 12 with both connector states.

The offline browser checks below passed at 1440 × 850 on desktop and at 390 × 850 and 320 × 850 with mobile touch emulation. The map rendered without horizontal page overflow or script errors. Physical phones were not tested.

| Step, in sequence | Observed result |
| --- | --- |
| Open the default view | B receives six seats, totalling 406 m |
| Close the middle connector | B takes a detour, totalling 496 m |
| Select the second policy | B and C together travel 729 m |
| Select C on the map | B’s routes dim |
| Reduce walking speed to 0.6 m/s | Total walking time reaches 20.25 person-minutes |
| Reduce open seats to zero | All nine displaced people remain unassigned |

## Interpretation limits

Walking cost measures cumulative person-time. A zero total with nine unassigned people means no route could be assigned. Always compare the unassigned count alongside distance and time. The model does not price lost meetings, account for accessibility requirements or optimize across all teams. A single cutoff cannot distinguish a late arrival from a no-show when both rooms are empty.

## Local floor plan experiment

The image supplies geometry only. All bookings, group sizes, sensor failures and arrival times remain synthetic. No actual office plan has been validated.

1. Open the local file picker under the policy controls. Select a flat, uniformly scaled PNG or JPEG up to 20 MB and 24 megapixels. Alternatively, the first button after the picker opens a calibrated practice layout. The second clears the editor and restores the default layout.
2. In the first tool, enter a known distance in metres and tap its endpoints. Use a long reference segment to reduce rounding error. A third tap starts a new calibration.
3. Use the room tools to mark entrances. B needs six seats when late, C needs three when incorrectly released during an outage, and E needs two if the cutoff precedes minute seven. Repeating a room moves its entrance. The second tool adds junctions and the third adds individual seats.
4. Choose the last tool. Tap a pair of points for each walkable segment. Place junctions at turns and shared crossings. Repeat a pair to close or reopen it. A red dashed segment is closed. Undo cancels a pending connection or reverses the latest geometry edit.
5. Change the policy, delay, outage, speed or open seat count. Check each route, total person-time and unassigned count. Seats open in placement order. Adding a seat opens all seats. The practice layout has six seats. With the default delay and outage, the second policy seats C first and leaves B unassigned. Disabling the outage lets B use all six.

### Save and replay an experiment

After calibrating a local drawing or opening the practice layout, select **설정 저장(JSON)** to download a settings file. Reopen the same original file or practice layout, then select **설정 불러오기(JSON)**. The preview confirms the drawing match and compares room, seat, corridor, closure and junction counts alongside calibration and simulation controls. It flags layout changes even when counts stay the same. Choose **취소** or press Escape to keep the current experiment and undo history. Only **적용** replaces the editor state and clears undo history. Invalid files and mismatched drawings cannot be applied. No automatic saving or transmission occurs. Reloading discards unsaved edits.

The JSON includes scale points and distance, entrances, numbered seats, junctions, corridor closures, seat availability, walking speed, policy, timing and sensor settings. Routes are recomputed. It omits image pixels and filenames. Keep both files private and outside the project because coordinates can reveal the layout.

Local images require browser support for a SHA-256 file fingerprint. A renamed byte-identical image works. Re-encoding the same drawing changes the fingerprint. Matching prevents accidental mix-ups but does not authenticate settings. Version 1 accepts up to 2 MB, 1,500 nodes and 10,000 connections.

To check replay, set the practice reference distance to 8 m, save, reopen the practice layout and load the JSON. Check that the reference distance changes from 4 m to 8 m in the preview. Cancel and confirm that 4 m remains, then reopen the file and apply it. The six B routes should again total 115.05 m under the default policy. The settings tests in `node test.js` cover round trips, mismatched sources and malformed records.

### Routing assumptions

The editor weights each bidirectional segment by pixel length times metres per pixel. Dijkstra’s algorithm finds shortest paths through junctions. Doors and seats are endpoints only. Lines crossing without a shared junction do not connect. Walls and stairs are not inferred from the image. Check every segment manually. A single scale cannot correct perspective or model multiple floors.

Unlike the default two-row layout, the editor uses the closest reachable free seats for each whole team, without a same-row constraint. A team may be spread across the floor. Missing calibration, absent entrances, insufficient seats and disconnected paths leave people unassigned. Zero walking time can therefore indicate failed placement.

### Reproduce the distance checks

Run `node test.js`. On the practice layout, the first two seats are eligible for the single-person test. The nearest route measures 3 + 4 + 2.5 = 9.5 m. Closing one entrance branch selects the equal-length alternative. Closing both leaves the person unassigned. Doubling the calibration distance doubles the route to 19 m. These checks and the policy tests passed.

For a separate browser check, use a synthetic 1000 × 800 PNG. Coordinates below are pixels from the top left. Calibrate (100,730) to (500,730) as 4 m. Connect B at (100,100) to a junction at (100,400). Connect that junction to six seats at x = 500 and y = 100 through 600 in steps of 100. With the second policy, outages off and B arriving at minute 14, the exact total rounds to 44.19 m.

| Offline viewport | Observed total | Person-minutes at 1.2 m/s |
| --- | ---: | ---: |
| Desktop 1440 × 850 | 44.15 m | 0.61 |
| Touch emulation 390 × 850 | 44.09 m | 0.61 |
| Touch emulation 320 × 850 | 44.19 m | 0.61 |

Pointer placement rounds to screen coordinates. The largest observed difference was about 0.10 m across six routes. All three runs exercised import, calibration, placement, sensor changes, closure, undo, arrival changes and reset. No non-file requests, page errors or horizontal overflow were observed. These results cover synthetic geometry and emulated mobile input only.

### Who waits if a room is reassigned?

Open the [control desk](campus/visitor.html?role=desk&lang=en) in a fresh tab. At 09:10, Room B has 50 minutes left. Keeping the booking makes an equal-sized team wait 50 minutes for a continuous 30-minute slot in B. Reassigning B immediately after confirming vacancy would cost the original team 30 minutes if they arrived now. Room A can accommodate the waiting team immediately. Switch to the tenant tab to compare the same snapshot.

Request a simulated check to hold release, then report occupancy on the on-site tab. No message is sent. The comparison uses the current signal, opening hours, room capacity, recorded equipment requirements and passage closures. It assumes no travel or setup time. It models a hypothetical request, not a measured queue or an actual second booking. The remaining time is not automatically reusable. Pending checks, missing signals, overlapping reservations and check-ins block release. A shorter slot cannot fit the hypothetical team even if it could be released.

Run `node visitor-test.js` for grace boundaries, conflicts, long bookings and late check-in.

**Read the evidence before releasing.** In the control desk comparison, change the grace period from 10 to 15 minutes at 09:10. The meter shows ten minutes since the booking started, leaving five minutes to wait. It does not track continuous vacancy. The role demo has only the current simulated signal and, when available, a same-minute on-site check. The separate 3D operations model tests consecutive empty minutes. Recorded measurements do not supply the tenant or desk signals.

Return to ten minutes and request a check. Open On site, select Empty for B, then return to the desk. Reassignment can be compared again, but the booking remains intact. Run `python3 visitor-walk-test.py` to exercise this sequence with touch and keyboard, including occupied and unknown signals.

### One occupied booking during a simulated outage

Open [Recorded data](index.html?lang=en#measured) and find **Release a room still in use?** below the day’s outage controls. This fixed example uses the 23 December 2017 headcount and light-based estimate in `measured-day.js` from [Room Occupancy Estimation](https://doi.org/10.24432/C5P605). One person was recorded throughout 12:00–12:30. The booking, ten-minute grace period and loss of estimates from 11:15 until 12:15 are simulated independently of the day controls.

Select 12:09, 12:10 and 12:15. Timed release counts silence as vacancy and cancels at 12:10. Holding preserves the booking until the estimate returns and shows occupancy. Recovery does not undo cancellation. Clear the outage checkbox to restore the original estimate, then return to 12:09 to replay. Both rules keep the unmasked booking. Only the estimate informs decisions. The headcount is for checking the result and cannot identify the person or prove a real booking existed.

Run `node measured.test.js` for the deadline, recovery, unmasked comparison and rewind checks.
