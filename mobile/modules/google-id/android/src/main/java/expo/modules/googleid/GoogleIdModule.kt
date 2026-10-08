package expo.modules.googleid

import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

// "Sign in with Google" button flow through Credential Manager: Android shows
// its account sheet and returns a Google ID token for our web client ID, which
// the server verifies (backend/internal/pkg/googleauth).
class GoogleIdModule : Module() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

  override fun definition() = ModuleDefinition {
    Name("GoogleId")

    // Resolves with the ID token, or null if the user closed the sheet.
    AsyncFunction("signIn") { webClientId: String, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.reject("NO_ACTIVITY", "The app is not in the foreground", null)
        return@AsyncFunction
      }
      val request = GetCredentialRequest.Builder()
        .addCredentialOption(GetSignInWithGoogleOption.Builder(webClientId).build())
        .build()
      scope.launch {
        try {
          val credential = CredentialManager.create(activity).getCredential(activity, request).credential
          if (credential is CustomCredential && credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
            promise.resolve(GoogleIdTokenCredential.createFrom(credential.data).idToken)
          } else {
            promise.reject("UNEXPECTED_CREDENTIAL", "Not a Google ID token", null)
          }
        } catch (e: GetCredentialCancellationException) {
          promise.resolve(null)
        } catch (e: GetCredentialException) {
          promise.reject("SIGN_IN_FAILED", "${e.type}: ${e.message}", e)
        } catch (e: Exception) {
          promise.reject("SIGN_IN_FAILED", e.message ?: e.toString(), e)
        }
      }
    }

    // Forgets the account chosen, so the next sign-in asks again.
    AsyncFunction("signOut") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.resolve(null)
        return@AsyncFunction
      }
      scope.launch {
        try {
          CredentialManager.create(context).clearCredentialState(ClearCredentialStateRequest())
        } catch (_: Exception) {
          // nothing to forget
        }
        promise.resolve(null)
      }
    }
  }
}
