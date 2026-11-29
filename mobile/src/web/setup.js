// Web build only (required from index.js): browser stand-ins for what
// react-native-web leaves out.
import { Alert } from 'react-native';

// react-native-web's Alert.alert does nothing. Map it onto the browser's own
// dialogs: one button → alert(); a cancel button and a choice → confirm().
// With several choices, confirm() runs the first that isn't "cancel".
Alert.alert = (title, message, buttons) => {
  const text = [title, message].filter(Boolean).join('\n\n');
  const list = Array.isArray(buttons) && buttons.length ? buttons : [{ text: 'OK' }];
  if (list.length === 1) {
    window.alert(text);
    list[0].onPress?.();
    return;
  }
  const cancel = list.find((b) => b.style === 'cancel');
  const choice = list.find((b) => b !== cancel) ?? list[0];
  if (window.confirm(text)) choice.onPress?.();
  else cancel?.onPress?.();
};
