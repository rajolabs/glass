# Contributing

Bug reports and small fixes are welcome. For a new feature or a change to how a component is used, please open a discussion first, so nobody builds something that can't be merged.

Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).

## Set up

You need the Node version in [.nvmrc](.nvmrc) and Yarn, which comes with the repo. npm does not work here, because the library and the example app share one Yarn workspace.

```sh
yarn
yarn example start
```

Then, in a second terminal, run the example app on Android:

```sh
yarn example android
```

or on iOS:

```sh
cd example/ios && pod install && cd ../..
yarn example ios
```

The library is in `src`, `android` and `ios`. The example app uses it straight from there: changes in `src` show up at once, changes in `android` or `ios` need the app built again.

To edit the native code, open `example/android` in Android Studio, or `example/ios/RajolabsGlassExample.xcworkspace` in Xcode after `pod install`.

## Before you send a pull request

```sh
yarn typecheck
yarn lint
```

- Keep it to one change.
- Try it on a real phone if it changes how something looks or moves, and say which phone. A short recording helps.
- Update the README when you change a prop.

## License of your changes

What you contribute is shared under the same license as the project, the [Mozilla Public License 2.0](LICENSE). Start new source files with the notice the others have.
