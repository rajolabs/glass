# Rajo Glass

Liquid glass for React Native, drawn on the GPU. The glass bends what is behind it at the rim, frosts it, splits its colours, and wobbles when you touch it.

Made for Android first, with its own shader. It comes as ready pieces: a tab bar, menus, buttons, a toggle, a slider, pull to refresh and progressive blur.

<p>
  <img src="docs/showroom.jpg" width="240" alt="The example app: every piece live in a box with three variations" />
  <img src="docs/lens.jpg" width="240" alt="The tab bar held: the selection lifts into a lens" />
  <img src="docs/menu.jpg" width="240" alt="A glass menu opened from a playlist" />
</p>

## Install

```sh
npm install @rajolabs/glass
```

Needs React Native 0.80 or newer with the New Architecture. Developed and tested on 0.89. It has native code, so rebuild the app after installing. It does not run in Expo Go.

## Use

Glass needs to know what it is looking through. Wrap that content in a `GlassSource`, and put the glass next to it, not inside it.

```tsx
import { GlassSource, GlassView } from '@rajolabs/glass';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

export function Screen() {
  return (
    <View style={{ flex: 1 }}>
      <GlassSource style={StyleSheet.absoluteFill}>
        <ScrollView>{/* your page */}</ScrollView>
      </GlassSource>

      <GlassView
        style={{ position: 'absolute', bottom: 40, left: 20, padding: 20 }}
        tint="rgba(255,255,255,0.2)"
        frost={4}
      >
        <Text>Play</Text>
      </GlassView>
    </View>
  );
}
```

## Which piece to use

| You want to | Use | Use something else when |
| --- | --- | --- |
| Move between the main screens | `GlassTabBar` | There are more than five screens |
| Switch between views of one page, like Day, Week, Month | `GlassSegments` | The words are long, or there are more than five: use `GlassMenu` |
| Offer more actions for a photo, a song, a message | `GlassMenu` | There is only one action: use `GlassButton` |
| Float one action over the page | `GlassButton` | It sits in a long list, one in every row: use a plain button |
| Turn one setting on or off | `GlassToggle` | It picks between two named things: use `GlassSegments` |
| Set a level, like volume | `GlassSlider` | The exact number matters: use a text field |
| Load new content when a list is pulled down | `GlassRefresh` | The page never changes, or updates by itself |
| Keep a header readable while the page scrolls under it | `GlassFade` | The app must run on slow phones: use a plain colour |
| Let pieces of glass join and split | `GlassContainer` | They never come close to each other: use `GlassView` |
| Make your own card, player or header | `GlassView` | Nothing moves or shows behind it: a plain `View` looks the same |

### Tab bar

<img src="docs/water.gif" width="400" alt="The tab lens stretching as it is shaken from side to side" />

The selected tab is a quiet pill. Press it and it lifts into a lens that follows your finger and sloshes like water when you shake it. Over a bright page the bar turns light, over a dark one it turns dark, unless you set `dark` yourself.

```tsx
<GlassTabBar
  tabs={[
    { label: 'Listen', icon: (color) => <PlayIcon color={color} /> },
    { label: 'Library', icon: (color) => <BooksIcon color={color} /> },
    { label: 'Search', icon: (color) => <SearchIcon color={color} /> },
  ]}
  selected={tab}
  onChange={setTab}
  accent="#FF9A3C"
/>
```

For a quieter bar, leave out the pill, the names, or both. `icon` is also told whether its tab is the selected one, so you can fill it in:

```tsx
<GlassTabBar
  pill={false}
  labels={false}
  tabs={[
    { label: 'Home', icon: (color, selected) => <HomeIcon color={color} filled={selected} /> },
    { label: 'Search', icon: (color) => <SearchIcon color={color} /> },
  ]}
  selected={tab}
  onChange={setTab}
/>
```

Keep giving each tab a `label` even when it is hidden: screen readers say it.

### Menu

Put one `GlassHost` around your whole app, outside any `GlassSource`, so menus open over everything.

```tsx
<GlassHost>
  <App />
</GlassHost>
```

Then wrap whatever should open a menu:

```tsx
<GlassMenu
  accessibilityLabel="More"
  items={[
    { label: 'Play', icon: (color) => <PlayIcon color={color} />, onPress: play },
    { label: 'Sort', items: [
      { label: 'By name', onPress: sortByName },
      { label: 'By date', onPress: sortByDate },
    ] },
    { label: 'Delete', destructive: true, onPress: remove },
  ]}
>
  <MoreIcon />
</GlassMenu>
```

Items can also be grouped, ticked, or put side by side:

```tsx
items={[
  { label: 'Like', icon: heart, small: true, onPress: like },
  { label: 'Share', icon: arrow, small: true, onPress: share },
  { label: 'By name', line: true, checked: sort === 'name', onPress: sortByName },
  { label: 'By date', checked: sort === 'date', onPress: sortByDate },
]}
```

`small` items that follow each other share one row, up to four. `line` starts a new group.

Tap to open it, or hold, slide to a row and let go. For a list row that already does something when tapped, use `opens="longPress"` and give the tap to `onPress`.

### Button

```tsx
<GlassButton label="Play" icon={(color) => <PlayIcon color={color} />} onPress={play} />
<GlassButton icon={(color) => <GearIcon color={color} />} accessibilityLabel="Settings" onPress={open} />
```

With a `label` it is a capsule, without one a circle. `color` fills it for the main action on a screen.

### Toggle and slider

```tsx
<GlassToggle value={on} onChange={setOn} />
<GlassSlider width={280} value={volume} onChange={setVolume} />
```

### Choices side by side

A bar of glass whose mark lifts into a drop when touched, and bends the words it crosses.

```tsx
<GlassSegments options={['Day', 'Week', 'Month']} selected={range} onChange={setRange} />
```

### Pull to refresh

A drop of glass comes out of the front camera as the page is pulled down. It tears off, waits with two small drops running round it, and goes back in when `refreshing` turns false. Put it around the whole screen: the `GlassSource` and the glass that lies on it.

```tsx
<GlassRefresh refreshing={loading} onRefresh={load}>
  <GlassSource style={StyleSheet.absoluteFill}>
    <ScrollView>{/* your page */}</ScrollView>
  </GlassSource>
  <GlassTabBar tabs={tabs} selected={tab} onChange={setTab} />
</GlassRefresh>
```

It finds the camera by itself, in a corner or in the middle. On a phone without one in the screen, the drop comes over the top edge. Android only for now: on iOS it shows its children and nothing to pull.

### Progressive blur

Lay it over the top or bottom of a page. Content blurs more and more toward the edge.

```tsx
<GlassFade edge="top" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 110 }} />
```

### Drops that merge

```tsx
<GlassContainer spacing={24} style={{ flexDirection: 'row', gap: 12 }}>
  <GlassView style={{ width: 56, height: 56 }} />
  <GlassView style={{ width: 56, height: 56 }} />
</GlassContainer>
```

Up to 8 pieces merge in one container.

## GlassView props

| Prop | Default | What it does |
| --- | --- | --- |
| `source` | `"default"` | Name of the `GlassSource` to look through |
| `overlay` | none | A second source drawn over the first, usually a `hidden` one |
| `cornerRadius` | capsule | Corner radius in dp |
| `tint` | faint white | Colour over the glass; its alpha is the strength |
| `refraction` | `1` | How hard the rim bends. Negative bends outward |
| `edge` | `14` | Width of the bending rim in dp |
| `frost` | `2` | Blur in dp. `0` is clear |
| `dispersion` | `0.1` | Colour split at the rim, 0 to 1 |
| `shine` | `0.6` | Light on the rim, 0 to 1 |
| `depth` | `0` | Shade inside the rim, 0 to 1 |
| `shadow` | `0.16` | Shadow under the glass, 0 to 1 |
| `interactive` | `true` | Swell and lean when touched |
| `elasticity` | `1` | Scales the springs. `0` turns them off |
| `tiltShine` | `true` | The shine moves as the phone tilts |
| `onBrightness` | none | Tells you when the page behind turns light or dark |

Every component's props are documented in its types.

## What each phone gets

| Phone | Glass |
| --- | --- |
| Android 13 and up | Everything |
| Android 12 | Frosted blur, tint and rim. No bending |
| Android 7 to 11 | Tint and rim. No blur |
| iOS | Early and not tested on a device yet. Uses the system glass on iOS 26 and a system blur before that |

### Best phones for it

The library picks the look from the Android version only. It does not check how fast the phone is, so a slow phone on Android 13 still gets the full effect.

| | Phone | Advice |
| --- | --- | --- |
| Best | Android 13 or newer, Pixel 5 class or faster, 6 GB of memory or more | Use everything |
| Test first | Android 13 or newer, budget chip or 4 GB of memory | Use less: see below |
| Simple look | Android 12 and older | Works, with the lighter look from the table above |

The memory sizes are a starting point, not measured limits. Try your own app on the slowest phone you support.

What we have tested:

- **Pixel 5, Android 14:** in the example app, about 1% of frames were late while scrolling fast or tapping tabs quickly.
- **Android 8.1, 10 and 13:** on emulators, for looks and behaviour, not speed.
- **Android 12 and budget phones:** not tested yet. Reports are welcome.

### Lighter glass for slower phones

Turn off the costly parts first: `GlassFade`, then `frost`. This example uses `isLowRamDevice` from [react-native-device-info](https://github.com/react-native-device-info/react-native-device-info), but any check of your own works.

```tsx
import { isLowRamDevice } from 'react-native-device-info';

const light = isLowRamDevice();

<GlassView
  frost={light ? 0 : 4}
  tint={light ? 'rgba(30,30,30,0.85)' : 'rgba(255,255,255,0.2)'}
  tiltShine={!light}
/>;

{!light && <GlassFade edge="top" style={styles.fade} />}
```

Clear glass over a busy page is hard to read, so make the tint stronger when you turn `frost` off. `isLowRamDevice` only catches the very weakest phones; to include more, check the memory size too.

## Good to know

- Glass redraws when the page behind it moves. A few pieces on screen are fine; one in every row of a long list is not.
- `frost` costs more than bending does, and `GlassFade` costs most. Clear glass is the cheapest.
- Right-to-left apps and the "Remove animations" setting are respected.
- Glass inside its own source cannot see that source. Keep them side by side.

## Example app

Every piece live with its variations, a music app, a bank app, a chat and a page for trying every setting are in [example](example). See [CONTRIBUTING.md](CONTRIBUTING.md) to run it.

## License

[Mozilla Public License 2.0](LICENSE). Copyright (c) 2026 [Rajo Labs](https://rajolabs.com).

In short, and the license itself is what counts:

- You can use the library in any app, free or paid. Your own code stays yours.
- If you change our files and ship the result, those files stay open under the same license, with our notice on them.
- The short examples on this page are free to copy without any notice.

The license covers the code, not the name. Please call a changed version something other than Rajo Glass. The photos in the example app belong to their photographers and are listed in [example/README.md](example/README.md).
