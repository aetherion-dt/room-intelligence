# Data attribution

Veliskaki, Angeliki · Koltsios, Stavros · Giannopoulos, Georgios · Klonis, Panagiotis · Bazakas, Charalampos · Papadopoulou, Georgia · Kuivjõgi, Helena · Võsa, Karl-Villem · Ferrantelli, Andrea · Kurnitski, Jarek · Ioannidis, Dimosthenis · Tzovaras, Dimitrios (2025). [SmartlivingEPC public building BIM model and measurements](https://doi.org/10.5281/zenodo.15782433), v1. Zenodo. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The floor boundaries and area values in building.js are simplified from the TalTech IFC model via Building Gym. Hourly CO₂ references are the mean of seven archived hourly series from that demo. Geometry, adapted data and corresponding imagery retain CC BY 4.0 attribution. Room uses, occupancy, calendars, light levels, BLE and sensor events are simulated. No affiliation or endorsement is implied.

## Archived sensor replay

The same CC BY 4.0 source and author attribution above apply to observations.js. From [Taltech.zip](https://zenodo.org/api/records/15782433/files/Taltech.zip/content), the file d2948a1d-b2a0-435b-a9f6-abe67df61b70_CO2SENSOR.csv supplied 96 timestamp and ppm pairs on 2025-03-22. Device and redundant unit columns were removed. Timestamps retain the source clock without a UTC offset. This illustrative high-variation day had the widest range among sensor-days with 96 readings covering 24 hours and all values strictly between 300 and 2500 ppm. It is not a typical-day estimate.

The replay averages four observations per hour. Each hourly mean at or above 950 ppm adds one simulated boost hour. No room assignment, occupancy, actual ventilation action or real-time connection is inferred. Missing data stops replay.

## Delivery sensitivity

The late-reading view applies one assumed delay (none, 15, 30, 45 minutes, or never delivered) to all 168 recorded hours of 2025-03-17 to 2025-03-23. A decision at the end of an hour uses the readings of that hour that have arrived strictly before it, with at least two or three required. The recorded week has four CO₂ readings in every hour. The delays are hypothetical and the source contains no arrival times.

The day comparison sets the same source records against two hypothetical delivery faults during 08:00–09:59 on 2025-03-22. One removes all samples in those hours. The other delays each by 30 minutes. Each decision uses only that hour’s samples received strictly before the following hour, with at least two required. Late records never enter another hour. The original timestamps are observation times, not actual arrival logs. Fewer boost hours do not imply savings or better ventilation.

Each on-time reading strictly above 950 ppm represents an estimated 15 minutes of exceedance. Unavailable intervals are counted separately. This is a sampling approximation, not an exposure measurement. The hourly control rule uses the inclusive threshold on the mean. Initial state and holds do not count as changes. The next valid decision is compared with the last valid state. Reception resumes at 10:00 without backfilling prior decisions.
