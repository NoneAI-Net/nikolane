# Nikolane brand guidelines

![Nikolane horizontal logo, wave symbol and home screen icon](preview.png)

**Nikolane is a self-hosted dashboard and trip log for Tesla drivers.** Drivers can customize the live dashboard, review routes, check energy use while parked and track charging costs. Vehicle records stay on the driver's computer.

The [five-page brand guide](Nikolane.pdf) shows the logo, color palette, typography and examples of the identity in the app. The app uses this branding.

> The name, the logo and all files in this folder are **not** covered by the project's open-source license. All rights are reserved; [Name and logo](../../../TRADEMARKS.md) says what is allowed without asking.

## Name and symbol

Write **Nikolane** as one word and pronounce it “Niko-lane.” Nikola Tesla’s first name and the word *lane* share the letters **la**. The two ends of the N run parallel like lanes on a road. The bends echo an alternating current waveform and the dashboard’s energy graph.

## Choosing an asset

| Placement | Asset | Usage |
| --- | --- | --- |
| Light sidebar or document | [Full logo on light](svg/lockup-light.svg) | Electric Blue and Midnight Blue, 164 px wide in the sidebar |
| Dark sidebar or document | [Full logo on dark](svg/lockup-dark.svg) | Light Blue and white, 164 px wide in the sidebar |
| Single-color print | [Midnight Blue](svg/lockup-ink.svg) or [white](svg/lockup-white.svg) | Choose the version with higher contrast against the background. |
| Narrow sidebar | [Wave on light](svg/mark-light.svg) or [wave on dark](svg/mark-dark.svg) | 36 px wide with a transparent background |
| Sign-in and first-time setup | [Rounded app icon](icons/app.svg) | 72 px for sign-in and 60 px for setup |
| Browser tab | [SVG](icons/favicon.svg) or PNG at [16](icons/favicon-16.png), [32](icons/favicon-32.png) or [48 px](icons/favicon-48.png) | The larger wave keeps the symbol legible at small sizes. |
| iOS home screen | [180 px](icons/apple-touch-icon.png) | Let the operating system round the corners. |
| Progressive web app | [192 px](icons/app-192.png) and [512 px](icons/app-512.png) | Set the manifest icon purpose to `any`. |
| Adaptive app icon | [512 px](icons/maskable-512.png) | Use a separate `maskable` entry. Extra padding protects the wave when the device crops the icon. |
| High-resolution app icon | [1024 px](icons/app-1024.png) | Full square with an opaque background |
| Project overview | [English banner](banners/readme-en.png) | 1600 × 600 px |

## Logo spacing and size

Use the full logo at widths of 120 px or more. At smaller sizes, use the wave alone. Leave clear space on all sides equal to at least one quarter of the wave’s height. Scale the artwork uniformly to preserve its proportions. The SVG files use vector outlines and require no installed fonts.

## Color and typography

The [brand CSS variables](brand.css) are separate from the app’s theme variables.

| Color | Hex | Role |
| --- | --- | --- |
| Electric Blue | `#164AFC` | Wave on light surfaces and background for the white app icon symbol |
| Light Blue | `#769BFF` | Wave on dark surfaces |
| Midnight Blue | `#080E2A` | Wordmark on light surfaces and dark backgrounds for the white wordmark |
| Ice White | `#F1F5FA` | Light backgrounds |

Use the system sans serif at 16 px for body text and 28 px at weight 600 for page titles. Use tabular figures for live readings and a smaller size for units. On the dashboard, green indicates regenerative braking and orange indicates power output.

## Attribution

Nikolane is an independent community project. The interface examples use simulated vehicle data. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
