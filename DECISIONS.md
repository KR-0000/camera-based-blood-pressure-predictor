# Why it is built this way

All errors are average absolute errors in mmHg, systolic / diastolic, on validation recordings.

## The models

| Question | What we found |
| --- | --- |
| How to get the true pressure? | Small secondary bumps distort the highest and lowest points of a window. The label is the median over complete heartbeats. [Review](configs/preprocessing_review.json) |
| What should the networks read? | The filtered pulse, its slope and its curvature. Filtering before trimming the ends improved the short CNN from 13.30 / 6.68 to 12.99 / 6.59. |
| Should rare pressures count more? | No. Weighting them more made the short CNN worse: 13.37 / 6.77. |
| Why two networks? | Together they score 11.35 / 5.80. The ResNet alone scores 11.45 / 5.84, so the second one helps only a little. |
| Why not LightGBM? | The original project also mixed in a tree model at 7%. It changed the result to 11.29 / 5.77, but it is a 69 MB file that needs a Python library. Too heavy for a web page. |

The scores of 12.99, 13.30 and 13.37 average three training runs. The others are from the one run used on the website. Saved scores of the original experiments are in [reports/final](reports/final).

## The camera

Finger-sensor windows were altered to look like camera signals ([camera_stress.py](reports/camera_stress.py), 1,200 recordings):

| Signal | Systolic | Diastolic |
| --- | ---: | ---: |
| Original | 11.72 | 6.04 |
| 30 frames a second | 11.77 | 6.14 |
| 30 frames a second, no sensor units | 13.35 | 6.78 |
| 30 frames a second, no sensor units, 10 dB noise | 18.71 | 10.81 |
| *Always guessing the median* | *17.85* | *8.69* |

Frame rate barely matters; noise does. So the website shows a blood pressure only when the pulse is clearer than 10 dB and the camera keeps up at least 18 frames a second. Otherwise it shows heart rate only, or asks for another try.

- **Try for blood pressure, fall back to heart rate.** On a Pixel 9 a fingertip pulse changed the picture by only about 0.1%. We gave 207 validation recordings that much camera noise: accepted heart rates were right over 90% of the time, but blood pressure was no better than guessing. So expect a heart rate from most finger scans.
- **The 10 dB limit.** We put 1,504 validation recordings with light camera noise through the website's own code. For the 704 above 10 dB the average error was 14.7 / 7.8, against 16.4 / 8.5 for guessing: better, but only a little. A stricter limit did not clearly help.
- **Hold the brightness.** A phone corrects its brightness in steps of about 1%, while a fingertip pulse measured on a Pixel 9 was about 0.2%. The finger scan therefore sets the exposure and sensitivity itself where the browser allows it, and removes any steps that remain.
- **15 seconds.** Heart rate is steadier over a longer recording. The networks still read 5 seconds at a time, and the website shows the median and the range.
- **In the browser.** No server is needed, so hosting is free and video stays on the device.
- **MediaPipe stays at 0.10.35.** Newer versions send usage data to Google.

## Limits

- Recordings, not patients, are kept apart between training and testing. The data has no patient identities.
- The test recordings were used once, for two earlier single models: ResNet 11.48 / 5.70 and short CNN 13.29 / 6.36.
- No camera prediction has been compared with a blood pressure monitor.
