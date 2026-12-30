# Nikolane 2.0: features and how to use them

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

**Contents:** [Signing in and help](#signing-in-and-help) · [Cockpit](#cockpit-the-live-dashboard) · [Your own Cockpit](#design-your-own-cockpit) · [Car](#car-everything-at-a-glance) · [Drives](#drives-every-trip-on-record) · [Parking](#parking-where-did-the-energy-go) · [Charging](#charging-every-kwh-every-cent) · [Statistics](#statistics-all-routes-on-one-map) · [Dates](#choosing-dates) · [Places and prices](#places-and-prices) · [Settings](#make-it-yours) · [Users](#users) · [Database](#database-management) · [Phone, tablet, desktop](#phone-tablet-and-desktop) · [Accounts and privacy](#accounts-and-privacy) · [Get started](#get-started) · [Limits of 2.0](#limits-of-20)

## Signing in and help

![The sign-in page: name, password, language and appearance](images/en/login.jpg)

**How to use it**

1. Open the address of your Nikolane in a browser, enter user name and password and tap **Sign in**. The eye beside the password shows what you typed.
2. Appearance and language are at the top right and can be changed before signing in.
3. **Help** opens this guide at any time, even without signing in. After signing in it is at the bottom of the menu on the left; on a phone it is the question mark at the top right of the car page. The guide opens in a new tab, so nothing you are doing is interrupted.

Forgotten your password? An administrator can set a new one under [Users](#users).

## Cockpit: the live dashboard

The car moves and the picture moves with it: speed, output and regeneration, current consumption, elevation, gradient, direction, tyre pressures, inside and outside temperature. While the car is navigating you also see the destination, the distance left, the arrival time and **the battery level on arrival**.

- **Two colours for power:** green is regeneration, orange is output.
- **The consumption curve of this trip** next to your overall average shows at once whether you are driving economically.
- **The map follows the car** and draws the road already driven. If an administrator allows it under *Settings → Maps → Navigation route*, it also shows the road to the destination; it can differ from the route in the car. This switch is for the web app only; the apps have their own.
- When parked it shows the last trip.
- **While charging, the charging panel opens by itself** when a built-in layout is in use: a car of glass, the battery inside filled in green up to its level, and the energy flowing in, faster with more power. Blue is AC, violet DC, red a Tesla Supercharger. With it come power, time left, energy and range added, voltage, current, cost and the curves of power and battery. The lightning button at the top switches between panel and layout, also in a layout of your own, where the panel can be added as a style of the Charging widget.

<img src="images/en/phone-cockpit.jpg" width="32%" alt="Cockpit on a phone, everything on one screen">

On a phone everything fits on one screen, without scrolling.

**How to use it**

1. Choose **Cockpit** in the menu. The green dot at the top right means that live data is connected.
2. Tap the full-screen button at the top right, ideal for a phone or tablet in a holder. In full screen the display stays on (this needs HTTPS, or the app opened on the computer it runs on).
3. On the map, `+` and `−` zoom, and the layer button switches between dark, standard, satellite and terrain. After dragging the map, the position button brings the car back to the centre and follows it again. The full-screen button on the map enlarges only the map.

> Keep your eyes on the road while driving. Change settings only when parked.

## Design your own Cockpit

There are two built-in layouts; the layouts button at the top right switches between them: **Detailed** has all driving data on one screen, **Simple** only speed, power, battery, destination and map.

You like neither? Make your own. **24 kinds of widgets, 146 styles and 6 colours** make a dashboard that is yours. This is another layout with the same data:

![An own layout: sport instruments, elevation, tyre rings, 24-hour status and battery health](images/en/cockpit-own.jpg)

![Editing a layout: choose style, colour and size](images/en/editor.jpg)

Besides speed, power and map there are Sentry Mode, charging details, doors and windows, cabin, parking losses, today and this week, car and software, battery health, the last charge, a 24-hour status and more. Each kind has 5 to 8 styles, and you see a preview before adding it.

![The widget gallery with a preview of each widget](images/en/widgets.jpg)

**How to use it**

1. In the Cockpit, tap the layouts button at the top right and choose **Change this layout** or **New empty layout**. The built-in layouts never change; you edit a copy. A copy of Simple is made of the widgets closest to it and looks a little different.
2. Tap **Add widget** and pick one from the gallery.
3. Select a widget to change its style and colour. Drag it to move it, drag a blue dot to resize it.
4. Switch between **Large screen**, **Upright** and **Phone sideways** to arrange each one. Those you leave alone are arranged automatically.
5. Give it a name and tap **Save**. Every step can be undone, and you can start again from the Detailed layout at any time.

You can save several layouts. **The layout you choose or save appears on all devices signed in with the same account**: design it at your desk, and it is there when you open the app in the car. With an account of their own, everyone in the family has their own Cockpit.

<img src="images/en/phone-cockpit-own.jpg" width="32%" alt="The same layout on an upright phone">

## Car: everything at a glance

![The car page: battery, range, position, last drive](images/en/car.jpg)

The first page after opening the app: battery, estimated range, where the car is and for how long, the last drive, temperatures, odometer, software version and tyre pressures. While driving it shows speed, power and the distance of this drive; while charging, power, energy and range added so far and the estimated cost.

**Last 24 hours** is a line from this time yesterday until now. Its colours show when the car was driving, charging, online, asleep or offline, and below it stands how long each of them was. With a mouse, rest on a part of the line to see its times. Where the line is empty, nothing was recorded. The Cockpit has the same as a widget.

The line **Server** shows when the data was last synced; tap it for the time of the latest reading. A sleeping car sends nothing new, and that is normal.

**How to use it:** Tap *Last drive* for its details. Tap **Open in maps** below the map to find your way back to the car with your phone's map app.

## Drives: every trip on record

![The drives page: list, route and figures](images/en/drives.jpg)

Every trip is recorded without pressing a button. The top sums up the chosen dates: total distance, number of drives, driving time, average consumption and energy; **All figures** adds average speed, top speed and the longest drive. The list is grouped by day, each with its number of drives and total distance.

Open a drive for distance, consumption, duration, energy, average speed, battery levels and odometer before and after, then the route on a map and the curves of consumption, speed, elevation and temperature (inside and outside). The dashed line in the consumption curve is **100% efficiency**: one kilometre driven uses exactly one kilometre of the displayed range.

**Short stops do not end a drive.** If you shift to P to pick somebody up or drop something off and drive on within 5 minutes, both parts count as one drive. Its distance and energy are added up, the duration is the time at the wheel, and the stops stand separately, with a **P** on the map. If the car was charged in between, there are always two drives. A quick there-and-back with a short stop therefore appears as one drive from home to home. An administrator can choose 2, 5, 10 or 15 minutes or turn this off under **Database → Recording**.

**How to use it**

1. Choose **Drives** in the menu and the dates at the top.
2. Tap a drive in the list. On a large screen the details appear beside it, on a phone as a new page.
3. **Long lists come in pages.** On a computer, the buttons below the list lead to the first, previous, next and last page, or type a page number and press Enter. On phones, tablets and other touch screens just keep scrolling: the next entries load by themselves. All lists in the app work this way.
4. Move the mouse or a finger along a curve to read the value and the time of day at that moment; the arrow keys work too. The moment stays when you switch between consumption, speed, elevation and temperature, and the route shows where the car was. The axis shows both the minutes since the start and the time.
5. **Open in Google Maps**, below the figures, shows the whole drive there. Google accepts only a few points on the way (nine, or three in the browser of a phone or tablet) and works out the route between them itself, so it can differ from the real one. The positions of start, end and these points go to Google when you tap it.
6. **Export track**, at the top, saves every recorded position as a file; you choose between KML and GPX. To see it on a Google map, sign in to [Google My Maps](https://www.google.com/mymaps) on a computer, create a map, choose *Import* and pick the KML file. Google Earth opens KML too. GPX also holds times and heights, for other map and sports programs.

<img src="images/en/phone-drive.jpg" width="32%" alt="Details of a drive on a phone">

## Parking: where did the energy go?

![The parking page: duration, losses and Sentry Mode of each stay](images/en/parking.jpg)

A parked car uses energy too. This page tells you how much, and why. The top sums up the loss, the loss per day, the time parked and how long Sentry Mode was on; **All figures** adds the loss as range and percent, the number of places and stays, the average power drawn and the time asleep.

Each stay shows **the loss in kWh and range**, its duration, the average power, the battery as a bar, the time asleep, and **how long and when Sentry Mode was on**. Sentry Mode counts only where it was recorded; if part of a stay is missing, the page says how much is known.

Every place has a number on the map and its name beside it. Tap the number or the name: the map goes there and shows how long you have been parked altogether and what it cost in energy, **and the list keeps only the stays at this place**. That answers questions such as "How much does Sentry Mode use in a day at the office?"

The parking and charging pages work the same way. On a large screen, choose an entry in the list: its details appear on the right, and the map below them moves to its place. Choose it again, or tap **All places** or an empty spot on the map, and all places are back. On a phone the map stands above the list and the details have a page of their own, where **View map** shows the exact position.

**How to use it**

1. Choose **Parking** in the menu and the dates.
2. Tap a stay for its details and the temperatures inside and outside. A sleeping car sends none; there the curve is broken. On a phone, tap **View stays** first to unfold the list.
3. Tap **Losses exclude charging** to see how much time was counted. If the car was charged during the stay, tap that line to open the charge.
4. Tap a number on the map or the name of a place for its total and its stays; **All places** takes the choice back. **Load more** shows further places.

## Charging: every kWh, every cent

![The charging page: list, cost, price and map](images/en/charging.jpg)

Every charge shows its cost, energy added, range added, price, duration, peak power, battery levels, **the charging curve**, and the curves of battery level and temperature, with AC and DC marked. The icon tells the charger: a plug for AC, a fast bolt for DC and a charging post for a Tesla Supercharger. The top sums up the known cost, energy added, range added, average price, charging time and peak power; **All figures** adds the number of charges, share of DC charging and charging efficiency. A charge that is still going on stands first in the list, and its figures keep up.

A map shows every place where the car was charged. Tap a number or a name for the total of that place and the charges there, just as on the [parking](#parking-where-did-the-energy-go) page.

Enter the price at home once, and the cost of every charge is worked out from then on. Earlier charges there without a cost are filled in as well. For charging anywhere else you can set a default price; 0 means free.

**How to use it**

1. Enter a price under [Places and prices](#places-and-prices).
2. Choose **Charging** in the menu and tap a charge.
3. Where prices vary, for example at a Supercharger, an administrator can tap **Enter cost** or **Change cost** and type in the amount of the bill.
4. While some charges have no cost yet, the top of the page says so, for example "3/5 charges priced". Tap it, and the list shows only the unpriced ones, so that you can fill them in one by one.

<img src="images/en/phone-charging.jpg" width="32%" alt="Details of a charge on a phone">

## Statistics: all routes on one map

![The statistics page: distance, energy, cost, chart and battery health](images/en/statistics.jpg)

At first sight: distance, driving time, a bar chart, average consumption and energy used for driving, and beside them the energy, range and cost of charging. The charging card leads to the charging page; if some charges have no cost, they can be unfolded there and opened. **All figures** adds time and number of charges, time parked and number of stays, energy lost while parked and Sentry Mode. **Battery health** shows the range of a full battery; enter the capacity when new, and after a few charges it also shows the change compared to new.

Further down, **all drives of the chosen dates are on one map**, each with its own number:

![The routes: each drive has a number and shows its details](images/en/routes.jpg)

Below it a second map shows **all charging places** of the same dates. The larger the circle, the more energy:

![The charging places with energy and cost, and the details of one place](images/en/spots.jpg)

**How to use it**

1. Choose **Statistics** in the menu. It begins with this week; other periods are described under [Choosing dates](#choosing-dates).
2. Point at a route, a number or a line in the list to see that drive's details. On a phone, tap it.
3. **Open drive** leads to the full page of that drive.
4. On the map of charging places, point at a place or its line to see the energy, range added, cost, average price, time, highest power and share of DC charging there. A click keeps the details open and lists the newest charges, which you can open.
5. The **parking map** at the end works the same way: the larger the circle, the longer the car stood there. A click lists the newest stays.

Very long periods: the figures and the bars always count everything, but each map and its list show at most the newest 1,000 drives, the 500 charging places with the most energy and the 500 parking places with the longest time. A note above the map says so. For earlier routes choose a shorter period.

## Choosing dates

![The date picker with a range of days](images/en/dates.jpg)

Drives, parking, charging and statistics choose their dates in the same way, and what you choose on one page also applies to the others.

**How to use it**

1. Tap one of the buttons below or beside the title. A large screen has **Day**, **7 days**, **Week**, **Month**, **Year**, **All** and **Custom**; a phone shows those used most.
2. Tap the dates beside the title to open the calendar: choose the first day, the last day, and **Apply**. On a phone the calendar also has **Day**, **Year** and **All**.
3. Tap the name of a month to jump to another one.
4. With **Day** chosen, **Previous day** and **Next day** turn the pages.

**Export to Excel**

The button **Export to Excel** beside the dates (on a phone only its arrow) saves everything in the chosen dates as an `.xlsx` file, in your language, units and time zone. A place chosen on the map does not narrow it.

- **Drives, parking, charging:** a sheet with the figures of the period and one with every entry. Drives have the coordinates of both ends, stays and charges those of their place.
- **Statistics:** the figures, the distance per bar, all drives, and the charging and parking places (at most 500 of each, as on the maps).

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
- **Maps:** OpenStreetMap (default), Google Maps (with your own key) or Esri (if the administrator allows it). Every map has a layer button, and beside it one that lets the map fill the whole screen. The same button or Escape closes it again.
- **Account and password:** tap your name at the top to change your password or sign out.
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
- **Short stops** on the same page sets how long the car may stand in P without ending a drive: off, 2, 5 (the usual choice), 10 or 15 minutes. This choice also changes how earlier drives are shown; the records themselves stay as they are.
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

[Set up your own Nikolane server](server.md) explains every step, and also how to open the app on your phone and from outside, back up, update and solve problems.

## Limits of 2.0

- **The record begins on the day you connect your Tesla.** The sooner you start, the more you will have.
- **The data comes through the Owner API,** which Tesla does not support for other apps. It may stop at any time. Tesla's official Fleet API is planned and cannot be chosen yet.
- Nikolane must keep running. Of drives made while it was stopped, only the distance and the battery levels are known afterwards.
- Elevation and gradient come only with Tesla's live stream while driving. Without the stream they stay empty, and the route is coarser.
- It shows one car.
- Navigation means destination, distance, time and battery on arrival. There are no turn-by-turn directions.
- Losses in kWh are estimated at first (marked ≈). After two longer charges your own car's efficiency is used.

How everything is calculated: [How it works](how-it-works.md).
