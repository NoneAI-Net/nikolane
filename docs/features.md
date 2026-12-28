# What Nikolane 2.0 can do

**English** · [Deutsch](features.de.md) · [中文](features.zh.md) · [Back to the README](../README.md)

**Your Tesla produces data every day. Nikolane turns it into pictures you understand at a glance, and keeps them on your own computer.**

On the road it is a live dashboard you design yourself. Once parked, it shows where the energy went, what it cost and which roads you took. Phone, tablet and desktop open the same address.

![The Cockpit during a drive: speed, power, navigation, map and consumption](images/en/cockpit.jpg)

| You want to know | Open |
|---|---|
| How fast, how much power, and how much battery is left on arrival? | [Cockpit](#cockpit-the-live-dashboard) |
| What does a day at the office with Sentry Mode cost in energy? | [Parking](#parking-where-did-the-energy-go) |
| What did charging cost at home, and what at the Supercharger? | [Charging](#charging-every-kwh-every-cent) |
| Why did last weekend's trip use so much? | [Drives](#drives-every-trip-on-record) |
| How far did I drive this month, and where? | [Statistics](#statistics-all-routes-on-one-map) |
| How much capacity has the battery lost? | [Statistics](#statistics-all-routes-on-one-map) |

> The pictures show invented data. Maps © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

**Contents:** [Cockpit](#cockpit-the-live-dashboard) · [Your own Cockpit](#design-your-own-cockpit) · [Car](#car-everything-at-a-glance) · [Drives](#drives-every-trip-on-record) · [Parking](#parking-where-did-the-energy-go) · [Charging](#charging-every-kwh-every-cent) · [Statistics](#statistics-all-routes-on-one-map) · [Dates](#choosing-dates) · [Places and prices](#places-and-prices) · [Settings](#make-it-yours) · [Database](#database-management) · [Phone, tablet, desktop](#phone-tablet-and-desktop) · [Accounts and privacy](#accounts-and-privacy) · [Get started](#get-started) · [Limits of 2.0](#limits-of-20)

## Cockpit: the live dashboard

The car moves and the picture moves with it: speed, output and regeneration, current consumption, elevation, gradient, direction, tyre pressures, inside and outside temperature. While the car is navigating you also see the destination, the distance left, the arrival time and **the battery level on arrival**.

- **Two colours for power:** green is regeneration, orange is output.
- **The consumption curve of this trip** next to your overall average shows at once whether you are driving economically.
- **The map follows the car** and draws the road already driven. If an administrator allows it under *Settings → Maps → Navigation route*, it also shows the road to the destination; it can differ from the route in the car. This switch is for the web app only; the apps have their own.
- When parked it shows the last trip; while charging, the charging power and the time left.

<img src="images/en/phone-cockpit.jpg" width="32%" alt="Cockpit on a phone, everything on one screen">

On a phone everything fits on one screen, without scrolling.

**How to use it**

1. Choose **Cockpit** in the menu. The green dot at the top right means that live data is connected.
2. Tap the full-screen button at the top right, ideal for a phone or tablet in a holder. In full screen the display stays on (this needs HTTPS, or the app opened on the computer it runs on).
3. On the map, `+` and `−` zoom, and the layer button switches between dark, standard, satellite and terrain. After dragging the map, the position button brings the car back to the centre and follows it again.

> Keep your eyes on the road while driving. Change settings only when parked.

## Design your own Cockpit

You don't like the standard look? Replace it. **24 kinds of widgets, 145 styles and 6 colours** make a dashboard that is yours. This is another layout with the same data:

![An own layout: sport instruments, elevation, tyre rings, 24-hour status and battery health](images/en/cockpit-own.jpg)

![Editing a layout: choose style, colour and size](images/en/editor.jpg)

Besides speed, power and map there are Sentry Mode, charging details, doors and windows, cabin, parking losses, today and this week, car and software, battery health, the last charge, a 24-hour status and more. Each kind has 5 to 7 styles, and you see a preview before adding it.

![The widget gallery with a preview of each widget](images/en/widgets.jpg)

**How to use it**

1. In the Cockpit, tap the layouts button at the top right and choose **Change this layout** or **New empty layout**. The standard layout never changes; you edit a copy.
2. Tap **Add widget** and pick one from the gallery.
3. Select a widget to change its style and colour. Drag it to move it, drag a blue dot to resize it.
4. Switch between **Large screen**, **Upright** and **Phone sideways** to arrange each one. Those you leave alone are arranged automatically.
5. Give it a name and tap **Save**. Every step can be undone, and the standard layout can be restored at any time.

You can save several layouts. **The layout you choose or save appears on all devices signed in with the same account**: design it at your desk, and it is there when you open the app in the car. With an account of their own, everyone in the family has their own Cockpit.

<img src="images/en/phone-cockpit-own.jpg" width="32%" alt="The same layout on an upright phone">

## Car: everything at a glance

![The car page: battery, range, position, last drive](images/en/car.jpg)

The first page after opening the app: battery, estimated range, where the car is and for how long, the last drive, temperatures, odometer, software version and tyre pressures. While charging it adds power, energy so far and the estimated cost.

**How to use it:** Tap *Last drive* for its details. Tap **Open in maps** below the map to find your way back to the car with your phone's map app.

## Drives: every trip on record

![The drives page: list, route and figures](images/en/drives.jpg)

Every trip is recorded without pressing a button. The cards at the top sum up the chosen dates: total distance, driving time, energy used, average consumption, average and top speed, longest drive. Open a drive for its route, distance, duration, consumption, energy, battery levels, odometer before and after, and the curves of consumption, speed, elevation and temperature (inside and outside). The dashed line in the consumption curve is **100% efficiency**: one kilometre driven uses exactly one kilometre of the displayed range.

**How to use it**

1. Choose **Drives** in the menu and the dates at the top.
2. Tap a drive in the list. On a large screen the details appear beside it, on a phone as a new page.
3. **Long lists come in pages.** On a computer, the buttons below the list lead to the first, previous, next and last page, or type a page number and press Enter. On phones, tablets and other touch screens just keep scrolling: the next entries load by themselves. All lists in the app work this way.
4. Move the mouse or a finger along a curve to read the value and the time of day at that moment. The axis shows both the minutes since the start and the time.
5. **Open in Google Maps**, below the map, shows the whole drive there. Google accepts only a few points on the way (nine, or three in the browser of a phone or tablet) and works out the route between them itself, so it can differ from the real one. The positions of start, end and these points go to Google when you tap it.
6. **Export the real track** saves every recorded position as a file. To see it on a Google map, sign in to [Google My Maps](https://www.google.com/mymaps) on a computer, create a map, choose *Import* and pick the KML file. Google Earth opens KML too. GPX also holds times and heights, for other map and sports programs.

<img src="images/en/phone-drive.jpg" width="32%" alt="Details of a drive on a phone">

## Parking: where did the energy go?

![The parking page: duration, losses and Sentry Mode of each stay](images/en/parking.jpg)

A parked car uses energy too. This page tells you how much, and why. Each stay has its place, duration, **the loss in kWh, range and percent**, the average power drawn, the time asleep, and **whether Sentry Mode was on and for how long**.

The map sums up each place: tap a number to see how long you have been parked there altogether and what it cost in energy. That answers questions such as "How much does Sentry Mode use in a day at the office?"

Parking and charging pages work the same way: choose an entry in the list, and the map moves to its place and shows its details. Choose it again, or tap **All places** or an empty spot on the map, and all places are in sight again. On a phone the details have a page of their own.

**How to use it**

1. Choose **Parking** in the menu and the dates.
2. Tap a stay for its details, the times when Sentry Mode was on, and the temperatures inside and outside. A sleeping car sends none; such gaps are dotted.
3. Tap a number on the map for the total of that place.

## Charging: every kWh, every cent

![The charging page: cost, price and power curve](images/en/charging.jpg)

Energy added, cost, price, battery levels, duration, peak power, **the charging curve**, and the curves of battery level and temperature, with AC and DC marked. The cards at the top show the total cost, average price, share of DC charging and charging efficiency.

A map shows every place where the car was charged: tap a number for the total of that place. The details of a charge, like those of a stay on the parking page, show the exact position on a map of their own.

Enter the price at home once, and the cost of every charge is worked out from then on. Earlier charges there without a cost are filled in as well. For charging anywhere else you can set a default price; 0 means free.

**How to use it**

1. Enter a price under [Places and prices](#places-and-prices).
2. Choose **Charging** in the menu and tap a charge.
3. Where prices vary, for example at a Supercharger, an administrator can tap **Enter cost** and type in the amount of the bill.

<img src="images/en/phone-charging.jpg" width="32%" alt="Details of a charge on a phone">

## Statistics: all routes on one map

![The statistics page: distance, energy, cost, chart and battery health](images/en/statistics.jpg)

Distance, time, energy, consumption, charging cost, time parked, energy used while parked (also as range) and Sentry Mode on one page. **Battery health** shows the range of a full battery; enter the capacity when new, and after a few charges it also shows the change compared to new.

Further down, **all drives of the chosen dates are on one map**, each with its own number:

![The routes: each drive has a number and shows its details](images/en/routes.jpg)

Below it a second map shows **all charging places** of the same dates. The larger the circle, the more energy:

![The charging places with energy and cost, and the details of one place](images/en/spots.jpg)

**How to use it**

1. Choose **Statistics** in the menu, then a day, the last 7 days, this week, month or year, everything, or your own range.
2. Point at a route, a number or a line in the list to see that drive's details. On a phone, tap it.
3. **Open drive** leads to the full page of that drive.
4. On the map of charging places, point at a place or its line to see the energy, cost, average price, time, highest power and share of DC charging there. A click keeps the details open and lists the newest charges, which you can open.
5. The **parking map** at the end works the same way: the larger the circle, the longer the car stood there. A click lists the newest stays.

Very long periods: the figures and the bars always count everything, but each map and its list show at most the newest 1,000 drives, the 500 charging places with the most energy and the 500 parking places with the longest time. A note above the map says so. For earlier routes choose a shorter period.

## Choosing dates

![The date picker with a range of days](images/en/dates.jpg)

Drives, parking, charging and statistics all use the same date picker.

**How to use it:** Tap **Custom**, then the first day, the last day, and **Apply**. Tap the name of a month to jump to another one. With **Day** chosen, the arrows go one day back or forward.

## Places and prices

![Editing a place: name, radius and price](images/en/place.jpg)

Turn "Unknown place" into "Home" and "Office". A place has a name, a radius, a price per kWh and a fixed fee per charge.

**How to use it (administrators)**

1. Open **Settings → Places and prices** and tap **Add place**.
2. Pick the position on the map, enter name, radius and price, and save. Earlier drives and stays show the new name at once.
3. **Default price** counts for charges outside all your places. 0 means free, empty means no cost is worked out. Changing it later leaves costs already worked out as they are.
4. If you don't want to name every place, switch on **Look up addresses**, here or at the first setup; *Settings → Maps* has a link to it. It is off at first, because it sends the coordinates of drives and stays to OpenStreetMap's address service.

## Make it yours

![The settings: language, units, model and colour](images/en/settings.jpg)

- **Car picture:** Model 3, Y, S, X and Cybertruck in their different years, in Tesla's colours or your own. The car seen from above in the Cockpit changes with it.
- **Language:** English, German, Chinese.
- **Appearance:** light, dark, or like your system. Language and appearance can also be chosen on the sign-in page; both begin with *Auto* and are kept in this browser.
- **Time zone:** the one of your browser, or one you choose. All dates and times follow it, also the hour at which a day begins; summer time is taken care of. It is kept in your account, for all your devices.
- **Units:** metric or imperial distances, bar or psi, °C or °F.
- **Entries per page:** from 5 to 50 for all lists, 20 to begin with. Every user has their own number, on all their devices.
- **Maps:** OpenStreetMap (default), Google Maps (with your own key) or Esri (if the administrator allows it). Every map has a layer button.

- **For everyone (administrators):** the connection to Tesla, places and prices, currency, the battery's capacity and the map services apply to all users and have their own group.

<img src="images/en/phone-settings.jpg" width="32%" alt="The settings on a phone">

![Light appearance](images/en/car-light.jpg)

**How to use it:** Choose **Settings** in the menu, or the button at the top right of the car page on a phone. The settings are a few short pages: a large screen shows their list on the left, a phone shows the list first. Changes apply at once.

## Users

![User management: list, role and last use](images/en/users.jpg)

Family or friends get their own account. The page **Users** is visible to administrators only. It shows who is an administrator, who is signed in and when each account was last used.

**How to use it (administrators)**

1. Choose **Users** in the menu. On a phone it is under **Settings → For everyone**.
2. Tap **Add user**, enter a name, choose the role and set a password. **Generate** suggests a random one.
3. Tap a user to change name or role, set a new password or delete the account. A new password or role signs that user out.

## Database management

![The database page: size, records and tables](images/en/database.jpg)

Look into the app's own database and keep it safe. The page **Database** is visible to administrators only.

- **Overview:** one bar shows what takes up the space: drives, charging, parking, accounts. Beside it are the latest backup, an integrity check and the free disk space. Choose a table to page through its content and sort it, and choose a record to see all its fields.
- **Query:** ask your own questions with SQL, starting from an example or from the list of tables. Queries can only read and are stopped after 10 seconds. Password hashes and sign-in tokens stay hidden.
- **Backup and restore:** one tap saves all data and accounts in one file. Restore the car's data, the accounts, or both.
- **Import and export:** take all car data to another Nikolane, or open single tables as CSV or JSON in other programs. An import adds what is missing and doubles nothing.

**How to use it (administrators)**

1. Choose **Database** in the menu. On a phone it is under **Settings → For everyone**.
2. Under **Backup and restore**, tap **Back up now**, then **Download**. The copy on the computer does not help if its disk fails, so keep the downloaded file elsewhere. There are no automatic backups.
3. To go back, tap **Restore** beside a backup, or choose a downloaded file, and confirm twice.

### Recording interval

![Recording interval: how often drives and charges are written](images/en/pace.jpg)

At first Nikolane writes a record every 10 seconds while driving and every 30 seconds while charging. That takes roughly 8 to 14 MB a year at one hour of driving a day. If you want finer routes and curves or a smaller file, choose another interval under **Database → Recording**: 1 to 60 seconds for drives and for charging. With 1 second every change is recorded, and the drives take roughly 75 to 140 MB a year. The page shows what each choice means in records and space.

- It applies at once and only to new data. Records that exist are never thinned out.
- Distance, top speed, energy added and peak power stay exact. The energy used on a drive is worked out from the average power of each interval.
- The longer the interval, the coarser the route on the map and the curves.
- How often Tesla is asked is a separate choice under **Settings → Tesla connection**: *Saving* (the usual one) or *Standard*. Only when Tesla sends no live stream during a drive do the questions follow the interval chosen here, with at least 5 seconds between them.

## Phone, tablet and desktop

Not one page shrunk to fit: phones get a menu at the bottom and a single column, tablets and desktops show list, map and details side by side. The browser in the car works too.

<img src="images/en/phone-car.jpg" width="32%" alt="The car page on a phone"> <img src="images/en/phone-statistics.jpg" width="32%" alt="Statistics on a phone">

**Use it like an app:** On an iPhone, open it in Safari and choose *Share → Add to Home Screen*. On Android, choose *Add to Home screen* or *Install app* in Chrome's menu.

## Accounts and privacy

- **The data stays on your computer.** It passes through no server of this project, and there is no tracking.
- **An account for everyone.** Administrators add, change and delete users. Other users see the data, design their own Cockpit and change their own password.
- **A protected login:** bots are kept out without a third-party service, and repeated wrong passwords lead to a temporary block.
- **Your Tesla password is never asked for.** You sign in on Tesla's own page. Nikolane gets a token for it, which it stores encrypted and never shows again. It only reads: it sends no commands and never wakes the car. The [README](../README.md#connect-your-tesla) says what the token can do and what the risks are.
- The server asks Tesla for the car's data. Apart from that, only three things contact the outside by themselves: map pictures, loaded by your browser, and the address lookup and the navigation route if you switch them on. Google Maps gets positions only when you tap a link to it. An exported track shows exactly where you were, so be careful whom you give it to.

**How to use it:** Administrators add users under **Users**. Changing a password signs out the other devices.

## Get started

You need a computer that stays on, with Docker, and your Tesla account.

    ./install.sh

1. Answer a few questions. At the end the script shows a setup code.
2. Open http://localhost:14080, enter the code and create the administrator's account.

   ![First setup: create the administrator's account](images/en/setup.jpg)

3. Choose the source of the data and sign in to Tesla.

   ![First setup: choosing the source and connecting](images/en/setup-source.jpg)

4. Go for a drive. When you are back, the first trip is waiting for you.

Options, access from the internet, backup and updates are in the [README](../README.md).

## Limits of 2.0

- **The record begins on the day you connect your Tesla.** The sooner you start, the more you will have.
- **The data comes through the Owner API,** which Tesla does not support for other apps. It may stop at any time. Tesla's official Fleet API is planned and cannot be chosen yet.
- Nikolane must keep running. Of drives made while it was stopped, only the distance and the battery levels are known afterwards.
- Elevation and gradient come only with Tesla's live stream while driving. Without the stream they stay empty, and the route is coarser.
- It shows one car.
- Navigation means destination, distance, time and battery on arrival. There are no turn-by-turn directions.
- Losses in kWh are estimated at first (marked ≈). After two longer charges your own car's efficiency is used.

How everything is calculated: [How it works](how-it-works.md).
