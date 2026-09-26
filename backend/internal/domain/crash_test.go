package domain

import "testing"

func TestCrashFingerprintGroupsSameBug(t *testing.T) {
	a := CrashFingerprint("TypeError: Cannot read property 'x' of undefined (at 12:40)",
		"TypeError: ...\n at renderItem (http://10.0.0.2:8081/index.bundle:120:33)\n at map (native)\n at other", "android")
	b := CrashFingerprint("TypeError: Cannot read property 'x' of undefined (at 99:1)",
		"TypeError: ...\n at renderItem (http://192.168.1.5:8081/index.bundle:980:2)\n at map (native)\n at else", "android")
	if a != b {
		t.Fatal("same error at different line numbers/hosts should group together")
	}
	if a == CrashFingerprint("TypeError: Cannot read property 'x' of undefined", "at renderItem\n at map", "ios") {
		t.Fatal("platform must be part of the fingerprint")
	}
	if a == CrashFingerprint("RangeError: something else", "at renderItem\n at map", "android") {
		t.Fatal("different messages must not group")
	}
}
