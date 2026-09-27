// Lifts its content above the on-screen keyboard. Used around bottom sheets in
// Modals: KeyboardAvoidingView doesn't work reliably inside an Android Modal
// (seen on a device: the keyboard covered the whole "add a child" sheet).
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';

const SHOW = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
const HIDE = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

export default function KeyboardAware({ children, style }) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(SHOW, (e) => setHeight(e.endCoordinates?.height || 0));
    const hide = Keyboard.addListener(HIDE, () => setHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return <View style={[{ flex: 1, paddingBottom: height }, style]}>{children}</View>;
}
