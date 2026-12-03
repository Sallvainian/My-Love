---
runScope: 'system'
runKey: 'system'
targetType: 'story'
targetId: ''
targetLabel: ''
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-map-criteria', 'step-04-analyze-gaps', 'step-05-gate-decision']
lastStep: 'step-05-gate-decision'
lastSaved: '2026-12-03'
coverageBasis: 'synthetic_requirements'
oracleConfidence: 'high'
oracleResolutionMode: 'synthetic_source'
oracleSources: ['src/', 'supabase/migrations/', 'supabase/functions/', 'ios/App/', 'owner approval of the full list, 2026-12-03']
externalPointerStatus: 'not_used'
oracleGranularity: 'criteria'
collectionStatus: 'COLLECTED'
sourceSha: '546866c6c17ec220286add173fd62ba66ed4306c'
tempCoverageMatrixPath: '/private/tmp/claude-501/s/116426887893/scratchpad/tea-trace-coverage-matrix-system-2026-12-03T21-00-15-994Z.json'
oracleLedger:
  - {"id":"AUTH-01","requirement":"With nobody signed in, every address shows the sign-in screen: email, password, \"Sign in\" and \"Continue with Google\". The app has no way to create an account or reset a password.","priority":"P0","source":"src/App.tsx:852, src/components/LoginScreen/LoginScreen.tsx:306, src/components/LoginScreen/LoginScreen.tsx:420"}
  - {"id":"AUTH-02","requirement":"\"Sign in\" stays disabled until both fields are filled; an email without the shape of an address shows \"Please enter a valid email address\" and a password under 6 characters shows \"Password must be at least 6 characters\", with nothing sent. A wrong email or password shows \"Invalid email or password. Please try again.\", an unconfirmed address shows \"Please confirm your email before signing in.\", and any other failure shows the sign-in service's own message or \"An unexpected error occurred. Please try again.\"","priority":"P1","source":"src/components/LoginScreen/LoginScreen.tsx:165, src/components/LoginScreen/LoginScreen.tsx:182, src/components/LoginScreen/LoginScreen.tsx:367"}
  - {"id":"AUTH-03","requirement":"After an accepted sign-in from the sign-in screen, that screen stays up reading \"Signing in...\" until the streak, the person's own profile and their partner have each answered or failed, or 1.5 seconds have passed; then the app opens. Reopening the app while already signed in, and a return from Google on the website, skip this wait.","priority":"P1","source":"src/App.tsx:429, src/App.tsx:459, src/stores/firstScreenReady.ts:20"}
  - {"id":"AUTH-04","requirement":"On the website, \"Continue with Google\" reads \"Redirecting to Google...\" and sends the browser to Google, which returns to the app's home address signed in. If the redirect cannot start, the screen shows \"Failed to initiate Google sign-in. Please try again.\"","priority":"P0","source":"src/api/auth/actionService.ts:208, src/components/LoginScreen/LoginScreen.tsx:230, src/components/LoginScreen/LoginScreen.tsx:404"}
  - {"id":"AUTH-05","requirement":"In the iPhone app, \"Continue with Google\" opens Apple's sign-in sheet instead of leaving the app; closing the sheet or declining at Google returns to the sign-in screen with no error. An installed app from before this feature shows \"Google sign-in needs the latest version of the app.\"","priority":"P1","source":"src/api/auth/nativeGoogleSignIn.ts:32, src/api/auth/nativeGoogleSignIn.ts:63, ios/App/App/NativeAuth.swift:31"}
  - {"id":"AUTH-06","requirement":"A return from a sign-in that did not finish shows one of four notices on the sign-in screen (cancelled; the sign-in service reported a problem; not the browser it was started in; link expired or already used), and the notice goes away at the next attempt. Only a sign-in started in this browser is accepted, so a link carrying someone else's sign-in cannot sign in or replace the account on the device.","priority":"P0","source":"src/components/LoginScreen/LoginScreen.tsx:99, src/api/supabaseClient.ts:209, src/api/supabaseClient.ts:71"}
  - {"id":"AUTH-07","requirement":"An account that has never chosen a name (its name is empty, is its own email, or is \"Unknown\") gets a blocking \"Welcome! What would you like to be called?\" step after sign-in, with no way to close it. The name must be 3 to 30 characters, not the account's email and not \"Unknown\"; \"Continue\" saves it and opens the app.","priority":"P1","source":"src/App.tsx:869, src/components/DisplayNameSetup/DisplayNameSetup.tsx:61, src/services/profileService.ts:57"}
  - {"id":"AUTH-08","requirement":"The name step refuses offline with \"You are offline. Name changes need a connection to save.\", and shows \"Could not find your profile to save the name to\" when the save changed nothing; in both cases it stays open. If the check for whether a name exists fails, the step is not shown, so a failed read never forces a named account into it.","priority":"P2","source":"src/components/DisplayNameSetup/DisplayNameSetup.tsx:73, src/components/DisplayNameSetup/DisplayNameSetup.tsx:129, src/App.tsx:398"}
  - {"id":"AUTH-09","requirement":"After sign-in (and the name step), a \"Welcome to Your App\" screen with falling hearts shows on a device's first open, and again whenever 60 minutes have passed since \"Continue\" was last pressed on it. Settings > \"Replay welcome message\" shows it again without restarting the 60 minutes, and tapping a push notification skips it.","priority":"P2","source":"src/App.tsx:179, src/App.tsx:910, src/components/Settings/Settings.tsx:382"}
  - {"id":"AUTH-10","requirement":"Reopening the app while signed in opens it without the sign-in screen: at once when the device is offline, and after at most 1.5 seconds when the server is slow or unreachable.","priority":"P1","source":"src/api/auth/sessionService.ts:15, src/api/auth/sessionService.ts:37, src/App.tsx:342"}
  - {"id":"AUTH-11","requirement":"An unreachable server never signs anyone out; only the stored sign-in being removed (a real log out, or the server refusing it) shows the sign-in screen. While the server cannot renew the sign-in, requests fail like a dropped connection, so screens keep their saved data instead of emptying; a device clock ahead of the server's does not end the sign-in either.","priority":"P0","source":"src/api/authStorage.ts:49, src/api/authStorage.ts:184, src/api/authStorage.ts:114"}
  - {"id":"AUTH-12","requirement":"When the server ends the sign-in (for example after \"Log out of all devices\" on another device), the sign-in screen shows, the account's saved data is deleted from the device, and the next sign-in opens on Home. A signed-out visit to a deep address such as the Profile page keeps that page through sign-in.","priority":"P0","source":"src/App.tsx:491, src/stores/slices/authSlice.ts:410, src/api/auth/sessionService.ts:187"}
  - {"id":"AUTH-13","requirement":"Settings > \"Log out\" signs out this device only and leads to the sign-in screen. It works with no connection or an unreachable server (the device is still signed out); any other failure shows \"Failed to log out. Please try again.\" and the person stays signed in.","priority":"P0","source":"src/components/Settings/Settings.tsx:294, src/api/auth/actionService.ts:128, src/api/auth/actionService.ts:140"}
  - {"id":"AUTH-14","requirement":"\"Log out of all devices\" first asks \"Log out on every device? You'll need to sign in again on each one.\"; offline it is refused before the question with \"You are offline. Logging out of all devices needs a connection to go through.\" If the other devices could not be reached, this device is still signed out and the sign-in screen says \"You're logged out on this device, but your other devices could not be logged out...\"","priority":"P1","source":"src/components/Settings/Settings.tsx:331, src/components/Settings/Settings.tsx:81, src/api/auth/actionService.ts:159"}
  - {"id":"AUTH-15","requirement":"Signing out deletes the account's data from the device: every saved offline copy and every cached picture; everything held on screen is cleared too. The server keeps everything, so it comes back at the next sign-in. In the iPhone app it also cancels the phone's scheduled date-reminder alerts (the dates themselves stay), removes delivered notifications and the icon badge, and stops pushes to the device.","priority":"P0","source":"src/stores/slices/authSlice.ts:75, src/stores/slices/authSlice.ts:165, src/stores/slices/authSlice.ts:106"}
  - {"id":"AUTH-16","requirement":"Signing out keeps what has not been sent yet (unsent notes and picks), so the owner can send it at their next sign-in. Device settings are kept, except this device's copy of the couple's anniversaries, which is cleared (the server keeps them).","priority":"P0","source":"src/stores/slices/authSlice.ts:62, src/stores/slices/authSlice.ts:399, src/stores/slices/authSlice.ts:490"}
  - {"id":"AUTH-17","requirement":"When a different account signs in on the same device (after a log out, over a live sign-in, or after the first account's sign-in ended unseen), the first account's saved data is deleted and its custom daily messages and favourites leave Home. A server answer for the earlier account that arrives after the change is thrown away.","priority":"P0","source":"src/stores/slices/authSlice.ts:520, src/stores/slices/authSlice.ts:542, src/stores/slices/partnerSlice.ts:182"}
  - {"id":"AUTH-18","requirement":"Settings > Profile shows an avatar letter (from the name, else the email), the name, the email, and \"Name\" and \"Birthday\" rows that read \"Not set\" when empty. The saved values show offline and after a failed refresh; the two rows cannot be opened until the profile has answered once, and a failed read with nothing saved opens them empty.","priority":"P2","source":"src/components/Settings/ProfilePage.tsx:55, src/components/Settings/ProfilePage.tsx:96, src/stores/slices/profileSlice.ts:143"}
  - {"id":"AUTH-19","requirement":"Name and Birthday are each edited on their own page, prefilled, with \"Save\" enabled only once the value has changed and is valid: a name of 3 to 30 characters (the account's email and \"Unknown\" are refused with a message when Save is pressed), a birthday from 1 Jan 1900 to yesterday. A save returns to the page above and the new value shows everywhere without a reload; the birthday page is also reached from Settings > Dates > Your birthday.","priority":"P1","source":"src/components/Settings/ProfilePage.tsx:121, src/components/Settings/settingsFields.ts:117, src/services/profileService.ts:150"}
  - {"id":"AUTH-20","requirement":"Offline, \"Save\" is refused with \"You are offline. Name changes need a connection to save.\" (or \"Profile changes\" for the birthday) and nothing changes. A failed save shows its reason (an unreachable server reads \"Couldn't reach the server. Check your connection and try again.\") and keeps what was typed; leaving without \"Save\" discards the edit, and a reload on either page shows the page above it.","priority":"P2","source":"src/components/Settings/stack/OneFieldPage.tsx:91, src/services/accountDataError.ts:112, src/components/Settings/Settings.tsx:95"}
  - {"id":"AUTH-21","requirement":"With no partner linked, the Partner tab shows \"Connect with Your Partner\" only once the server, or a saved server answer, has said there is none; until then it reads \"Loading partner information...\". If that cannot be found out and nothing is saved, it shows \"Couldn't load your partner\" (with \"Try again\" online, or \"You're offline. Connect to load your partner.\"), never the connect screen; Settings > Partner then reads \"You aren't linked with a partner yet.\" with a \"Go to Partner\" row.","priority":"P1","source":"src/components/PartnerView/PartnerView.tsx:161, src/components/PartnerView/PartnerLoadError.tsx:32, src/components/Settings/PartnerPage.tsx:88"}
  - {"id":"AUTH-22","requirement":"A partner is found only by the full, exact email they sign in with (any letter case): \"Find\" is disabled until the text looks like an email, runs only when pressed, and editing the box clears the answer. The answer is the account (its name, or the email if no name is chosen) with \"Send Request\", or \"That account is already connected with a partner.\", or \"No account uses that email...\" (also the answer for one's own email), or \"Couldn't search just now. Check your connection and try again.\"","priority":"P1","source":"src/components/PartnerView/PartnerConnect.tsx:54, src/components/PartnerView/PartnerConnect.tsx:194, supabase/migrations/20260926000000_find_partner_by_email.sql:73"}
  - {"id":"AUTH-23","requirement":"\"Send Request\" adds the person under \"Sent Requests\" as \"Pending\" with the date sent and empties the search box; there is no control to withdraw it. It is refused offline (\"You are offline. Partner requests need a connection to send.\"), when the sender already has a partner (\"You already have a partner\"), and when the same request is already pending (\"You already have a pending request to this user\").","priority":"P1","source":"src/components/PartnerView/PartnerConnect.tsx:72, src/components/PartnerView/PartnerConnect.tsx:250, src/api/partnerService.ts:266"}
  - {"id":"AUTH-24","requirement":"Requests received are listed with the sender's name (or email), the date, and \"Accept\" and \"Decline\". The sent and received lists load only while online, and a failed load shows no requests at all instead of an error.","priority":"P2","source":"src/components/PartnerView/PartnerConnect.tsx:274, src/components/PartnerView/PartnerView.tsx:77, src/api/partnerService.ts:342"}
  - {"id":"AUTH-25","requirement":"\"Accept\" links the two accounts: the accepter's Partner tab switches to the partner's name, and the sender's open app, on any screen, picks up the link without a reload.","priority":"P1","source":"src/stores/slices/partnerSlice.ts:372, src/hooks/usePartnerLinkListener.ts:71, src/api/moodSyncService.ts:1147"}
  - {"id":"AUTH-26","requirement":"Accept and Decline are refused offline (\"You are offline. Partner requests need a connection to accept.\" / \"...to decline.\"). Accepting when either person already has a partner shows \"This request can no longer be accepted: one of you already has a partner.\"; any other failure shows an error line above the connect heading; \"Decline\" removes the request from the list.","priority":"P1","source":"src/api/partnerService.ts:375, src/api/partnerService.ts:411, src/components/PartnerView/PartnerConnect.tsx:91"}
  - {"id":"AUTH-27","requirement":"Once linked, the Partner tab is headed with the partner's name (\"Partner\" if they never chose one), and Settings > Partner shows their Name, Email and, when known, \"Linked since\", all read-only. These show from the saved copy offline and after a failed refresh, and nowhere is there a way to unlink.","priority":"P2","source":"src/components/PartnerView/PartnerView.tsx:177, src/components/Settings/PartnerPage.tsx:65, src/stores/slices/partnerSlice.ts:217"}
  - {"id":"AUTH-28","requirement":"Server rule: a signed-in person can read only their own profile and their partner's, and can change only their own name and birthday. They cannot change the stored email or who their partner is, and signing in never overwrites a chosen name.","priority":"P0","source":"supabase/migrations/20260925000000_rls_initplan_photos_users.sql:60, supabase/migrations/20260912030000_profile_name_email_ownership.sql:132, supabase/migrations/20260924000000_birthdays_wedding_date.sql:30"}
  - {"id":"AUTH-29","requirement":"Server rule: a person can create a partner request only as themselves, never to themselves, and only one pending request to the same person; they can see only requests they sent or received and cannot edit one directly. The pending-requests list returns only the caller's own pending requests, with the other person's name and email.","priority":"P0","source":"supabase/migrations/20251206024345_remote_schema.sql:279, supabase/migrations/20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:366, supabase/migrations/20260926010000_my_pending_partner_requests.sql:80"}
  - {"id":"AUTH-30","requirement":"Server rule: only the person a request was sent to can accept or decline it, and only while it is pending; accepting is refused if either person already has a partner. Accepting links both accounts and declines every other pending request involving either of them; a new request queues a push and a bell line for the person asked, an acceptance does the same for the asker, and a decline sends nothing.","priority":"P0","source":"supabase/migrations/20260818000000_revoke_anon_execute_and_fix_partner_guards.sql:144, supabase/migrations/20261031040000_push_partner_requests.sql:96, supabase/migrations/20261129010000_notification_kinds.sql:174"}
  - {"id":"HOME-01","requirement":"Today's message is picked from the calendar date alone, so the same day always gives the same message on that device. The pool is the 365 built-in messages (put on the device at first start) plus the account's own custom messages that are not drafts, and the pick for each day is remembered on the device.","priority":"P1","source":"src/utils/messageRotation.ts:25, src/stores/slices/messagesSlice.ts:444, src/stores/slices/settingsSlice.ts:127"}
  - {"id":"HOME-02","requirement":"The message card shows a category label (Why I Love You, Beautiful Memory, Daily Affirmation, Our Future, Special Message), the text, a heart button, a share button and the hint \"Swipe left or right to see other messages\". Share opens the phone's share sheet; where there is none it copies the text and shows \"Message copied to clipboard!\".","priority":"P2","source":"src/components/DailyMessage/DailyMessage.tsx:29, src/components/DailyMessage/DailyMessage.tsx:184, src/components/DailyMessage/DailyMessage.tsx:357"}
  - {"id":"HOME-03","requirement":"Swiping left (or the left arrow key) shows the previous day's message, and swiping right goes back toward today. You can go back at most 30 days, never earlier than the couple's start date, never past today, and reopening the app returns to today.","priority":"P2","source":"src/components/DailyMessage/DailyMessage.tsx:85, src/utils/messageRotation.ts:58, src/stores/slices/messagesSlice.ts:483"}
  - {"id":"HOME-04","requirement":"Tapping the heart saves or removes a favourite on the account (server first), fills the heart and follows the account to other devices; favourites are private to the person. Offline it is refused with \"You are offline. Favorites need a connection to save.\" beside the buttons and the heart does not change; any other failure shows its reason there until the message changes.","priority":"P2","source":"src/stores/slices/messagesSlice.ts:385, src/services/storage.ts:167, supabase/migrations/20260922000000_local_data_tables.sql:167"}
  - {"id":"HOME-05","requirement":"While the message is not ready Home shows \"Loading your daily message...\". After 10 seconds, or on a start-up error, it shows \"Failed to load message\" (or the error) with a Retry button that runs start-up again.","priority":"P2","source":"src/components/DailyMessage/DailyMessage.tsx:121, src/components/DailyMessage/DailyMessage.tsx:132, src/components/DailyMessage/DailyMessage.tsx:148"}
  - {"id":"HOME-06","requirement":"The message, the account's custom messages and its favourite marks show from the copy saved on the device, with no connection needed. The server's answer replaces that copy only when the read succeeds.","priority":"P1","source":"src/stores/slices/settingsSlice.ts:155, src/stores/slices/messagesSlice.ts:330, src/stores/slices/messagesSlice.ts:374"}
  - {"id":"HOME-07","requirement":"On sign-out the account's custom messages and favourite marks leave Home (a custom message on screen is removed), its saved copy is deleted from the device, and the next account gets its own.","priority":"P0","source":"src/stores/slices/authSlice.ts:440, src/stores/slices/authSlice.ts:449, src/stores/slices/authSlice.ts:76"}
  - {"id":"HOME-08","requirement":"The \"Together for\" card counts up live, every second, from the couple's start date and time (years, days, then hours, minutes and seconds). A linked couple with no start date sees \"Not set yet / Set your start date in Settings\"; with no partner, or nothing known yet, the card is absent. A tap opens the Together since page.","priority":"P1","source":"src/components/RelationshipTimers/TimeTogether.tsx:65, src/components/RelationshipTimers/TimeTogether.tsx:67, src/components/RelationshipTimers/TimeTogether.tsx:101"}
  - {"id":"HOME-09","requirement":"Birthday cards show \"{name} turns {age}\" (or \"You turn {age}\") with the days left and a live clock to midnight, and \"Happy Birthday!\" highlighted on the day. An unset birthday reads \"Not set yet\" (yours adds \"Set it in Settings\"); your card is alone and full width with no partner; a tap opens that birthday's page.","priority":"P2","source":"src/components/RelationshipTimers/BirthdayCountdown.tsx:88, src/components/RelationshipTimers/BirthdayCountdown.tsx:142, src/components/RelationshipTimers/BirthdayWeddingCards.tsx:46"}
  - {"id":"HOME-10","requirement":"The Wedding card shows only for a linked couple: \"Date TBD\" until a date is set, then the days left and a live clock, and \"Today!\" on the day. Once the wedding date has passed the card disappears from Home.","priority":"P2","source":"src/components/RelationshipTimers/BirthdayWeddingCards.tsx:73, src/components/RelationshipTimers/EventCountdown.tsx:121, src/components/RelationshipTimers/EventCountdown.tsx:141"}
  - {"id":"HOME-11","requirement":"\"Upcoming\" lists events and anniversaries together, soonest first, two per row, at most 6 cards, with nothing to say more exist. Events show only if dated today or later; an anniversary always shows at its next yearly date; on the same day an event comes before an anniversary.","priority":"P1","source":"src/App.tsx:115, src/App.tsx:966, src/components/RelationshipTimers/eventCountdownHelpers.ts:154"}
  - {"id":"HOME-12","requirement":"An event card shows its icon, name, note, days left and live clock, reads \"Today!\" highlighted on the day, and removes itself at the next local midnight so the next date takes its place without a reload. An anniversary card does the same but never retires, and on its day plays a 3-second sparkle animation once.","priority":"P2","source":"src/components/RelationshipTimers/EventCountdown.tsx:135, src/App.tsx:790, src/components/CountdownTimer/CountdownTimer.tsx:57"}
  - {"id":"HOME-13","requirement":"The Upcoming area shows nothing until the first read settles, unless the saved copy is already known to hold no upcoming event. Then it shows \"No upcoming events yet.\", or \"Unable to load events — check your connection, then come back to Home.\" only when the read failed and there is nothing to show; cards already on screen stay through a failed refresh or while offline.","priority":"P1","source":"src/components/RelationshipTimers/eventCountdownHelpers.ts:88, src/App.tsx:1072, src/stores/slices/eventsSlice.ts:522"}
  - {"id":"HOME-14","requirement":"Home's \"Add\" button opens the New event form directly, and every date card opens that date's page. Pages opened this way keep Home lit in the dock and Back returns to Home.","priority":"P2","source":"src/App.tsx:1059, src/stores/slices/navigationSlice.ts:328, src/components/Navigation/AppNavigation.tsx:140"}
  - {"id":"HOME-15","requirement":"Events and anniversaries are re-read on every arrival at Home or the Dates list and whenever the connection changes. They are also re-read when the partner adds, edits or deletes one while both are online, when the app returns to the front (at most every 30 seconds), and after the live connection re-joins.","priority":"P2","source":"src/App.tsx:735, src/hooks/useDatesChangedListener.ts:44, src/hooks/useDatesChangedListener.ts:77"}
  - {"id":"HOME-16","requirement":"Settings > Dates lists every date in groups: Together (Together since, Wedding), Birthdays (You, then the partner by name), Events (upcoming, soonest first), Anniversaries, and Past (past events, newest first). An empty group is not shown; dates read \"Sat 14 Nov\" this year, \"3 Feb 2022\" in another year, \"4 Apr\" for yearly dates and \"Not set\" when unset. Events are read 50 upcoming and 50 past at a time, with a \"Load more\" row while more exist, whose failure keeps the rows and shows its reason.","priority":"P1","source":"src/components/Settings/DatesPage.tsx:234, src/components/Settings/settingsFields.ts:64, src/services/eventsService.ts:267"}
  - {"id":"HOME-17","requirement":"With no partner linked, the Together group and the partner's birthday row are absent. Once the server confirms there is no partner, only the person's own events and anniversaries are listed, and the Together since, Wedding and partner-birthday pages go back to the Dates list.","priority":"P2","source":"src/components/Settings/DatesPage.tsx:199, src/components/Settings/DatePages.tsx:60, src/components/Settings/DatePages.tsx:281"}
  - {"id":"HOME-18","requirement":"The \"+\" button on Dates asks Event or Anniversary (or Cancel), then opens a form with Cancel and Add. An event needs a name (1 to 100 characters) and a real date, and may have a note (up to 500 characters) and an icon (Calendar, Ring or Plane; Calendar by default). An anniversary needs a name and a real date, with an optional note and no length limits; a successful Add returns to where the form was opened and does not open the new date.","priority":"P1","source":"src/components/Settings/NewDatePages.tsx:226, src/components/Settings/NewDatePages.tsx:340, src/components/Settings/EventPages.tsx:65"}
  - {"id":"HOME-19","requirement":"Add is refused offline before anything is sent (\"You are offline. Events need a connection to save.\", or \"Anniversaries\"), keeping what was typed. A failure shows its reason, keeps the fields and lets you try again, and a second tap while saving is ignored. An event whose save got an unreadable answer locks Add for that form so it cannot be created twice; retrying an anniversary never creates a second one.","priority":"P1","source":"src/components/Settings/NewDatePages.tsx:235, src/components/Settings/NewDatePages.tsx:268, src/services/anniversariesService.ts:94"}
  - {"id":"HOME-20","requirement":"An event's page lists Name, Date, Note and Icon; an anniversary's lists Name, Date and Note. Each row opens a one-field page whose Save is enabled only when the value changed and is valid (event name 1 to 100, event note up to 500, anniversary name not empty, a real date). A save returns one level; offline it is refused with a message; a failure keeps what was typed; leaving without Save discards the edit.","priority":"P1","source":"src/components/Settings/EventPages.tsx:329, src/components/Settings/AnniversaryPages.tsx:215, src/components/Settings/stack/OneFieldPage.tsx:86"}
  - {"id":"HOME-21","requirement":"\"Delete event\" and \"Delete anniversary\" ask \"Delete this event?\" (or \"anniversary\") first. Offline they are refused before the question, and again on confirm, with \"… need a connection to delete.\" A successful delete returns to the Dates list, a failure shows its reason, and a date the partner already deleted counts as deleted.","priority":"P1","source":"src/components/Settings/useDateDelete.tsx:48, src/components/Settings/useDateDelete.tsx:57, src/stores/slices/eventsSlice.ts:687"}
  - {"id":"HOME-22","requirement":"Server rule: both partners can read, edit and delete every event and anniversary of the couple. A new one is always recorded under the person who added it and can never be moved to the other person; someone with no partner sees and changes only their own, and nobody outside the couple sees any.","priority":"P0","source":"supabase/migrations/20261105000000_partners_share_events_and_anniversaries.sql:24, supabase/migrations/20261105000000_partners_share_events_and_anniversaries.sql:72, supabase/migrations/20260818000002_create_events_table.sql:74"}
  - {"id":"HOME-23","requirement":"If the partner deletes a date while its page or one of its field pages is open, the page goes back to the Dates list once the server confirms it is gone. Saving an edit to a date that is already gone shows an error and removes it from every list.","priority":"P2","source":"src/components/Settings/EventPages.tsx:209, src/stores/slices/eventsSlice.ts:656, src/stores/slices/datesSlice.ts:416"}
  - {"id":"HOME-24","requirement":"Together since is a date and a time that cannot be in the future. Either partner can set it and the last save wins. It needs a linked partner (\"Link a partner first to set your start date\") and a connection (\"You are offline. Couple settings need a connection to save.\"), and its row cannot be opened until the couple's data has loaded.","priority":"P1","source":"src/components/Settings/DatePages.tsx:136, src/components/Settings/settingsFields.ts:169, src/stores/slices/datesSlice.ts:583"}
  - {"id":"HOME-25","requirement":"The Wedding date is any real date, past or future, that either partner can set. While one is set, a \"Clear\" button puts it back to \"Not set\" and returns to the Dates list; offline, Clear and Save are refused with a message. The server lets only the two partners read or write the couple's start and wedding dates.","priority":"P2","source":"src/components/Settings/DatePages.tsx:180, src/components/Settings/DatePages.tsx:237, supabase/migrations/20260923020000_couple_settings.sql:56"}
  - {"id":"HOME-26","requirement":"Your own birthday can be set to any real date from 1 Jan 1900 up to yesterday. The partner's birthday is shown read-only with \"{name} sets this in their Profile.\" The server grants a person write access to their own birthday only; that only they and their partner can read it is taken from the migration's note, and the read rule itself is UNVERIFIED.","priority":"P1","source":"src/components/Settings/settingsFields.ts:127, src/components/Settings/DatePages.tsx:288, supabase/migrations/20260924000000_birthdays_wedding_date.sql:30"}
  - {"id":"HOME-27","requirement":"A reload on a one-field page or an add form shows the page above it. A reload on an event's or anniversary's page shows its title and nothing else until the date is loaded, then the page, or the Dates list if it no longer exists. All dates show offline from the copy saved on the device, and sign-out clears them from the screen and deletes that copy.","priority":"P2","source":"src/components/Settings/stack/SettingsStack.tsx:165, src/components/Settings/EventPages.tsx:236, src/stores/slices/authSlice.ts:247"}
  - {"id":"HOME-28","requirement":"In the iPhone app only (not the website or the Home Screen web app), each date's page has a \"Remind me\" switch, on by default, with the note \"A month and a week before.\" An event has it only while upcoming, and an anniversary only once it is saved to the account. It cannot be changed offline (\"You are offline. Reminders need a connection to save.\"), and while the main Date reminders switch is off it is disabled with \"Date reminders are off. Turn them on in Notifications.\" Each person's choices are private to them and follow their account.","priority":"P2","source":"src/components/Settings/RemindMe.tsx:66, src/components/Settings/EventPages.tsx:278, supabase/migrations/20261101010000_countdown_marks.sql:60"}
  - {"id":"HOME-29","requirement":"The iPhone app schedules reminders at 9:00 local time: \"Tomorrow: {name}\" the day before every date and \"Today: {name}\" on the day for everything except events. With Remind me on, it adds \"In a month: {name}\" and \"In a week: {name}\". The names are the event's or anniversary's name, \"Our anniversary\" (the start date each year, never the original day), \"Wedding day\" then \"Wedding anniversary\" once it has passed, and \"{name} turns {age}\" or \"You turn {age}\"; only the 64 soonest are scheduled.","priority":"P1","source":"src/services/dateReminders.ts:173, src/services/dateReminders.ts:286, src/services/dateReminders.ts:372"}
  - {"id":"HOME-30","requirement":"The Notifications page in the iPhone app has a \"Date reminders\" switch (\"At 9:00 the day before, and on the day for birthdays and anniversaries.\"); off cancels every scheduled reminder and on schedules them again. Reminders are rebuilt from the data saved on the phone at sign-in, when notification permission is granted, on each return to the app, and whenever a date or a switch changes. They are left untouched if any needed saved data is missing, are scheduled only when notifications are allowed, are all cancelled on sign-out, and a tapped reminder opens Home.","priority":"P1","source":"src/components/Settings/NotificationsPage.tsx:194, src/services/dateRemindersAtLaunch.ts:140, src/services/dateReminders.ts:456"}
  - {"id":"DAILY-01","requirement":"Daily is one of the five dock buttons (the old `/mood` address opens it too). It shows today's date and one \"{This} or {That}?\" question shared by the couple.","priority":"P1","source":"src/components/Navigation/AppNavigation.tsx:91, src/components/DailyQuestion/DailyQuestion.tsx:436, src/App.tsx:226"}
  - {"id":"DAILY-02","requirement":"The server picks the question the first time either partner opens that date, and both partners get the same one. A question the couple wrote that is due comes first; otherwise it is a random one from the 520 built-in questions plus the couple's own already-asked ones, with no repeat until all have been used.","priority":"P1","source":"supabase/migrations/20261106000000_daily_question_written_questions.sql:289, supabase/migrations/20261106000000_daily_question_written_questions.sql:303, supabase/migrations/20261106000500_daily_question_coach_pool.sql:29"}
  - {"id":"DAILY-03","requirement":"Each partner's \"today\" follows their own phone: the server works out the date from the time zone the phone reports. Partners in different time zones can be on different dates' questions for a few hours.","priority":"P1","source":"supabase/migrations/20261105210000_daily_question_own_clocks.sql:282, src/api/dailyQuestionApi.ts:150, src/api/dailyQuestionApi.ts:179"}
  - {"id":"DAILY-04","requirement":"To answer, tap one of the two options and then \"Send my pick\"; Send is disabled until an option is chosen and while sending. A pick can never be changed: the server keeps the first one and a repeat just returns it.","priority":"P1","source":"src/components/DailyQuestion/DailyQuestion.tsx:463, src/components/DailyQuestion/DailyQuestion.tsx:494, supabase/migrations/20261105210000_daily_question_own_clocks.sql:185"}
  - {"id":"DAILY-05","requirement":"Picking is blind: before your own pick you see only \"{Partner} has picked\" or \"hasn't picked yet\". The server hands over the partner's choice only once your own pick for that day exists and the day belongs to your current couple.","priority":"P0","source":"src/components/DailyQuestion/DailyQuestion.tsx:428, supabase/migrations/20261105030000_daily_question_days_and_picks.sql:327"}
  - {"id":"DAILY-06","requirement":"With only your pick in, you see \"Your pick\" with its time, \"Your half is in. The streak lights up when {partner} answers too.\", and a dashed \"Waiting on {partner}\" card. A partner with no name is called \"your partner\".","priority":"P1","source":"src/components/DailyQuestion/DailyQuestion.tsx:504, src/components/DailyQuestion/DailyQuestion.tsx:919, src/components/DailyQuestion/DailyQuestion.tsx:611"}
  - {"id":"DAILY-07","requirement":"Once both have picked, the reveal shows \"You\" and the partner's pick with \"Same picks\" or \"Different picks\". \"Reply in Love Notes\" opens Love Notes with that question attached to the reply.","priority":"P1","source":"src/components/DailyQuestion/DailyQuestion.tsx:515, src/components/DailyQuestion/DailyQuestion.tsx:416, src/services/noteReply.ts:20"}
  - {"id":"DAILY-08","requirement":"The partner's pick appears without a reload, on any screen: their app sends a signal naming only the day (never the choice) and yours re-reads the day and the streak. The same re-read runs when the app comes back to the front, when the live connection (re)joins, and 5 seconds after local midnight (once more 5 seconds later if the old date is still showing).","priority":"P1","source":"src/api/dailyQuestionApi.ts:280, src/hooks/useDailyPickListener.ts:65, src/hooks/useDailyDayRereads.ts:76"}
  - {"id":"DAILY-09","requirement":"A pick is refused, and nothing is sent, when the phone's date is no longer the question's date. A notice says \"The date has changed since this question was shown. Check today's question and pick again.\" and today's question loads.","priority":"P1","source":"src/stores/slices/dailyDaySlice.ts:750, src/api/dailyQuestionApi.ts:118, src/components/DailyQuestion/DailyQuestion.tsx:888"}
  - {"id":"DAILY-10","requirement":"The server also refuses a pick whose time is more than 5 minutes ahead of the server's clock or more than 5 minutes before the question was created (\"Your phone's clock looks wrong…\"). It refuses one whose date, in the zone it was made in, is not the question's date, or one for a day that is not the caller's couple's.","priority":"P1","source":"supabase/migrations/20261105210000_daily_question_own_clocks.sql:194, supabase/migrations/20261105210000_daily_question_own_clocks.sql:200, src/api/dailyQuestionApi.ts:126"}
  - {"id":"DAILY-11","requirement":"A pick made offline, or one whose request is lost on the way, is kept on the phone with the moment and time zone it was made in. The card shows \"Your pick\" and \"Waiting for a connection to send your pick.\" (or \"Sending your pick…\" when online), never a reveal.","priority":"P0","source":"src/stores/slices/dailyDaySlice.ts:757, src/stores/slices/dailyDaySlice.ts:788, src/components/DailyQuestion/DailyQuestion.tsx:443"}
  - {"id":"DAILY-12","requirement":"Kept picks are sent automatically at app start and when the connection returns, oldest first, and count for their own date even after midnight. If the server cannot be reached while online, sending is retried after 5, 10, 20 and 40 seconds, then every 60 seconds.","priority":"P0","source":"src/App.tsx:659, src/stores/slices/dailyDaySlice.ts:278, src/services/pickQueue.ts:4"}
  - {"id":"DAILY-13","requirement":"If the server refuses a kept pick for good, the options come back with the reason shown and the pick is never re-sent; refused picks for other days are cleared once today's question loads. Unsent picks survive a reload and sign-out and go out when that same account signs in again.","priority":"P1","source":"src/stores/slices/dailyDaySlice.ts:498, src/components/DailyQuestion/DailyQuestion.tsx:485, src/services/pickQueue.ts:44"}
  - {"id":"DAILY-14","requirement":"Today's question saved on the phone shows first, including after a reload, and offline it stays up with no error. With nothing saved it says \"Loading today's question…\"; a failed load shows the reason with Retry, keeps what is on screen, and never turns into the \"link\" invitation or undoes a reveal.","priority":"P1","source":"src/stores/slices/dailyDaySlice.ts:613, src/stores/slices/dailyDaySlice.ts:644, src/components/DailyQuestion/DailyQuestion.tsx:971"}
  - {"id":"DAILY-15","requirement":"With no partner linked, Daily shows no question, only \"Link with your partner\" with a \"Go to Partner\" button. It is replaced by the question without a reload when the partner request is accepted.","priority":"P1","source":"src/components/DailyQuestion/DailyQuestion.tsx:950, src/hooks/useDailyPickListener.ts:75, supabase/migrations/20261105210000_daily_question_own_clocks.sql:277"}
  - {"id":"DAILY-16","requirement":"Partners take turns by calendar date to write the next question. After the writer's own pick is confirmed by the server, on that same date, a sheet \"Write tomorrow's question?\" opens with This and That fields, a live \"{Partner} will see\" preview, \"Send for tomorrow\" and \"No thanks, pick one for us\"; it never opens for a pick still waiting offline.","priority":"P1","source":"supabase/migrations/20261106000000_daily_question_written_questions.sql:279, src/components/DailyQuestion/DailyQuestion.tsx:705, src/components/DailyQuestion/WriteQuestionSheet.tsx:147"}
  - {"id":"DAILY-17","requirement":"Written-question limits are judged by the server: each option 1 to 40 characters after trimming spaces, the two different ignoring capitals, only the day's writer, only after their own pick, only while it is still that date for them, once per day. The app does not check first; a refusal's reason (or the offline sentence) shows in the sheet, which stays open.","priority":"P1","source":"supabase/migrations/20261106000000_daily_question_written_questions.sql:136, supabase/migrations/20261106000000_daily_question_written_questions.sql:158, src/components/DailyQuestion/WriteQuestionSheet.tsx:97"}
  - {"id":"DAILY-18","requirement":"A written question is asked on the next date that has no question yet, normally tomorrow. If the partner's clock has already opened tomorrow, the sheet names the weekday instead (\"Write Saturday's question?\"), and if the date moved while the sheet was open, a line after sending says \"{Partner} gets it on Sunday.\"","priority":"P2","source":"supabase/migrations/20261106000000_daily_question_written_questions.sql:170, src/components/DailyQuestion/writeDay.ts:13, src/components/DailyQuestion/DailyQuestion.tsx:556"}
  - {"id":"DAILY-19","requirement":"\"No thanks\" is remembered on this device for that day (the last 31 are kept; another device may ask again). A tap outside or Escape hides the sheet only until Daily is next opened, and a sent question ends it for the day.","priority":"P2","source":"src/services/dailyWriteDeclined.ts:21, src/components/DailyQuestion/DailyQuestion.tsx:700, src/components/DailyQuestion/WriteQuestionSheet.tsx:112"}
  - {"id":"DAILY-20","requirement":"Right after your answer is confirmed while Daily is open (including an offline pick going through), a sheet asks once \"Do you want to nudge your partner?\" with Nudge and Not now. It waits behind the +1 screen and the write sheet, is not offered again after a reload, and goes away if the partner answers or the question closes.","priority":"P1","source":"src/components/DailyQuestion/DailyQuestion.tsx:733, src/components/DailyQuestion/DailyQuestion.tsx:776, src/components/DailyQuestion/NudgeSheet.tsx:86"}
  - {"id":"DAILY-21","requirement":"The Waiting card has its own \"Nudge {partner}\" button, separate from the prompt, so each question allows at most two nudges per person. The button is greyed once used and hidden once the day has ended on the partner's clock; the server also refuses a nudge before your own pick, after the partner has picked, or after that moment.","priority":"P1","source":"src/components/DailyQuestion/DailyQuestion.tsx:312, supabase/migrations/20261127000000_daily_nudge_per_question.sql:196, supabase/migrations/20261127000000_daily_nudge_per_question.sql:217"}
  - {"id":"DAILY-22","requirement":"A nudge gives the partner a push \"{Name} nudged you\" (unless they switched that push off) and a line in their notification bell. A nudge sent before 8:00 AM on the partner's clock is held and delivered between 8:00 and 8:30 their time, only if they still have not answered, and two held nudges give one push.","priority":"P1","source":"supabase/functions/send-push/payload.ts:265, supabase/migrations/20261127000000_daily_nudge_per_question.sql:526, supabase/migrations/20261129010000_notification_kinds.sql:278"}
  - {"id":"DAILY-23","requirement":"Offline, a nudge tap sends nothing and shows the offline sentence. A refusal shows \"Your nudge could not be sent.\"; if the answer was lost the app checks the day again and shows \"We couldn't check if your nudge went through. Try again?\" only when that check fails too; \"already sent\" counts as sent, and the sheet cannot be dismissed mid-send.","priority":"P2","source":"src/stores/slices/dailyDaySlice.ts:913, src/api/dailyQuestionApi.ts:89, src/components/DailyQuestion/NudgeSheet.tsx:59"}
  - {"id":"DAILY-24","requirement":"The streak is counted only by the server. A date counts when both answered its question; the big number is all such dates ever, \"in a row\" is those since the last missed date, and a date is missed only once it has ended on both partners' clocks without both answers, so a late offline pick corrects the count.","priority":"P1","source":"supabase/migrations/20261127020000_streak_calendar_week.sql:130, supabase/migrations/20261127020000_streak_calendar_week.sql:163, supabase/migrations/20261107010000_couple_streak.sql:25"}
  - {"id":"DAILY-25","requirement":"The streak is orange when your date is done, blue when a date was missed since the last done one, grey otherwise. That colour shows on Daily's chip (total and \"N in a row\"), the Partner card and the dock's Daily flame (plain when grey, unlinked or not loaded).","priority":"P1","source":"supabase/migrations/20261127020000_streak_calendar_week.sql:168, src/components/DailyQuestion/DailyQuestion.tsx:205, src/stores/dockDailyFlame.ts:20"}
  - {"id":"DAILY-26","requirement":"The week row shows Sunday to Saturday of the current week as flames with weekday letters: orange for done, blue for missed, grey for the rest, today outlined until done. While blue, Daily adds \"Your streak went cold\": \"{Yesterday was / Tuesday was / The last N days were} missed, so it's frozen at {total}. You keep the {total}. Both answer today to light it back up.\"","priority":"P2","source":"src/components/shared/StreakWeek.tsx:47, src/components/shared/StreakWeek.tsx:170, src/components/DailyQuestion/DailyQuestion.tsx:244"}
  - {"id":"DAILY-27","requirement":"The last streak saved on the phone shows first, and offline. After midnight an orange streak from yesterday is shown as not yet done today with the week moved to today; the phone never changes a count or marks a date missed. A failed read keeps what is shown, and Daily shows no streak error.","priority":"P1","source":"src/services/dailyStreakCopy.ts:78, src/stores/slices/dailyStreakSlice.ts:179, src/stores/slices/dailyStreakSlice.ts:247"}
  - {"id":"DAILY-28","requirement":"When the total is higher than this device last celebrated, Daily shows a full-screen +1: the flame turns orange, the number rolls up with \"+1\", and it says \"You and {partner} both answered.\" with \"N days in a row!\" and a \"See {partner}'s pick\" or \"Continue\" button. It plays once per new total per device (not on reload, a second tab or the Partner page), the first streak a device ever sees is recorded silently, and Reduce Motion shows the end state without movement.","priority":"P1","source":"src/components/DailyQuestion/StreakUp.tsx:130, src/services/dailyCelebrated.ts:115, src/components/DailyQuestion/DailyQuestion.tsx:833"}
  - {"id":"DAILY-29","requirement":"While the streak says a date is done but that date's reveal is not on screen yet (a push opened offline, a failed day load, yesterday's day still up past midnight), the +1 waits and plays once when the reveal arrives. For a day on screen with only your pick in that the streak marks done, Daily also hides \"Your half is in\", the Waiting card and the nudge prompt.","priority":"P2","source":"src/components/DailyQuestion/streakClaimWait.ts:56, src/components/DailyQuestion/streakClaimWait.ts:70, src/components/DailyQuestion/DailyQuestion.tsx:772"}
  - {"id":"DAILY-30","requirement":"Every 25 answered-together days, a milestone screen follows the +1: a flaming heart, the total, \"You and {partner} have answered together on {total} days.\", and \"New badge unlocked\" with four badges (25 to 100, then 125 to 200, and so on). It shows once per milestone per device, and if the +1 was cut short it shows by itself the next time Daily opens.","priority":"P2","source":"src/components/DailyQuestion/Milestone.tsx:83, src/components/DailyQuestion/milestoneBadges.ts:19, src/services/dailyCelebrated.ts:149"}
  - {"id":"DAILY-31","requirement":"When the second partner answers, the first gets a push \"You both answered today's question\" (unless switched off). In the iPhone app that push carries the new streak, kept only for the signed-in account, so the app opens on it before its own read; it is dropped if older than the saved streak and cleared at sign-out.","priority":"P1","source":"supabase/functions/send-push/handler.ts:418, src/services/pushedStreak.ts:101, ios/App/Shared/PushedStreakStore.swift:45"}
  - {"id":"DAILY-32","requirement":"A server job runs every 5 minutes. A linked person with a phone registered for pushes and a known time zone, who has not answered today, gets one \"Time's running out!\" push between 8:00 and 8:30 PM on their own clock.","priority":"P1","source":"supabase/migrations/20261127010000_three_daily_pushes.sql:107, supabase/migrations/20261126000000_daily_reminders_schedule.sql:206, supabase/functions/send-push/payload.ts:68"}
  - {"id":"DAILY-33","requirement":"With a partner linked, the Partner page shows their name and a streak card (total \"days answered together\", \"N in a row\", week row, \"Next milestone: X days · Y to go\"). \"Loading your streak...\" shows only when nothing is saved, and an error with Retry (online only) only when the read failed with nothing to show.","priority":"P1","source":"src/components/PartnerView/PartnerView.tsx:188, src/components/PartnerView/StreakCard.tsx:87, src/components/PartnerView/PartnerView.tsx:207"}
  - {"id":"DAILY-34","requirement":"Under the streak, a \"Past questions\" card lists the three newest questions both answered, each with the two picks (yours first) and Same or Different, plus \"See all\". The card is hidden when there are none, and the page updates live when the partner picks or a link is accepted.","priority":"P2","source":"src/components/PartnerView/PastQuestionsCard.tsx:33, src/components/PartnerView/PastQuestionsCard.tsx:71, src/hooks/usePartnerStreakListener.ts:51"}
  - {"id":"DAILY-35","requirement":"The Past questions page lists every question both answered, newest first, with its date, \"You: …\", \"{Partner}: …\" and Same or Different, under \"Same pick on X of your Y days\"; it loads 30 at a time as you near the end. The server returns only days both answered, and only the current couple's.","priority":"P1","source":"src/components/PartnerView/PastQuestionsPage.tsx:284, src/components/PartnerView/PastQuestionsPage.tsx:137, supabase/migrations/20261107020000_daily_history.sql:68"}
  - {"id":"DAILY-36","requirement":"Saved past questions show at once and offline. \"Loading your past questions...\" shows only with nothing saved, \"No past questions yet\" when there are none, and a failed read shows the reason with Retry (online only); after a full first page loads online, the rest of the history is quietly saved for offline.","priority":"P1","source":"src/components/PartnerView/PastQuestionsPage.tsx:254, src/components/PartnerView/PastQuestionsPage.tsx:347, src/stores/slices/dailyHistorySlice.ts:175"}
  - {"id":"DAILY-37","requirement":"The Past questions page has its own back arrow and keeps Partner lit in the dock. Back returns to Partner even after a reload on the page, a reload reopens it, and with no partner it redirects to the connect screen.","priority":"P2","source":"src/components/PartnerView/PastQuestionsPage.tsx:203, src/components/PartnerView/PartnerView.tsx:115, src/App.tsx:258"}
  - {"id":"DAILY-38","requirement":"A Love Notes reply box for an earlier day, or a bell line about an earlier answer, opens Past questions scrolled to that day. The page loads older pages until the day is found and otherwise stays at the top.","priority":"P2","source":"src/components/love-notes/NoteReplyBox.tsx:95, src/components/Navigation/NotificationsBell.tsx:296, src/components/PartnerView/PastQuestionsPage.tsx:149"}
  - {"id":"DAILY-39","requirement":"Sign-out clears the day, streak and past questions from the screen and deletes their saved copies; only unsent picks stay. If the partner changes within a session, the old couple's day, streak and past questions are cleared at once and items saved with the old partner are not shown.","priority":"P0","source":"src/stores/slices/authSlice.ts:275, src/stores/slices/dailyDaySlice.ts:449, src/services/dailyDaysCopy.ts:108"}
  - {"id":"DAILY-40","requirement":"App users have no direct access to the stored questions, days, picks, nudges or reminders. Every read and write goes through server functions open only to signed-in accounts, which work out the couple from the signed-in account, so nobody can read or write another couple's days.","priority":"P0","source":"supabase/migrations/20261105030000_daily_question_days_and_picks.sql:162, supabase/migrations/20261125000000_daily_push_sender.sql:122, supabase/migrations/20261106010000_daily_question_day_by_id.sql:49"}
  - {"id":"NOTES-01","requirement":"Opening Love Notes shows the thread saved on the phone, plus any notes still waiting to be sent, straight away. The newest 50 notes from the server then replace it, and the list opens at the newest note.","priority":"P1","source":"src/stores/slices/notesSlice.ts:1283, src/stores/slices/notesSlice.ts:1267, src/components/love-notes/MessageList.tsx:568"}
  - {"id":"NOTES-02","requirement":"A spinner shows only when nothing is saved yet, and an empty thread says \"No messages to show\". If loading fails or the phone is offline, notes on screen stay with no error banner; an empty thread shows the reason in a banner with a Dismiss button.","priority":"P2","source":"src/components/love-notes/MessageList.tsx:464, src/stores/slices/notesSlice.ts:1391, src/components/love-notes/LoveNotes.tsx:287"}
  - {"id":"NOTES-03","requirement":"With no partner linked, the thread shows \"Partner not configured\". When a partner is linked while the chat is open, the thread loads and the partner's name appears without reopening the screen.","priority":"P2","source":"src/stores/slices/notesSlice.ts:1253, src/hooks/useLoveNotes.ts:152, src/components/love-notes/LoveNotes.tsx:178"}
  - {"id":"NOTES-04","requirement":"Scrolling to within 10 notes of the top loads the next 50 older notes with a spinner and keeps the reader's place; when all are loaded it says \"This is the beginning of your love story\". Offline nothing is asked for and no error shows; a failed older load is tried again after scrolling away and back.","priority":"P2","source":"src/components/love-notes/MessageList.tsx:399, src/stores/slices/notesSlice.ts:1416, src/components/love-notes/MessageList.tsx:88"}
  - {"id":"NOTES-05","requirement":"Sending a text note shows it at once as \"Sending...\", empties the box, and sends notes one at a time in the order written. Enter sends, Shift+Enter starts a new line, Escape empties the box.","priority":"P1","source":"src/stores/slices/notesSlice.ts:1719, src/stores/slices/notesSlice.ts:973, src/components/love-notes/MessageInput.tsx:191"}
  - {"id":"NOTES-06","requirement":"Send is disabled for an empty note with no picture and for text over 1000 characters; a counter appears from 900 characters and \"Message is too long (max 1000 characters)\" shows over the limit. Web-page code is stripped from the text, and the server itself refuses text over 1000 characters or a note with neither text nor picture.","priority":"P1","source":"src/components/love-notes/MessageInput.tsx:229, src/utils/messageValidation.ts:59, supabase/migrations/20261128120000_love_notes_text_or_picture.sql:20"}
  - {"id":"NOTES-07","requirement":"A text note written offline is kept on the phone, shows \"Waiting to send\", survives a reload, and is sent once when the connection returns, at app start, or on the 5-minute check. If a send fails for a passing reason while online it is retried after 5, 10, 20 and 40 seconds, then every minute.","priority":"P0","source":"src/stores/slices/notesSlice.ts:1729, src/App.tsx:656, src/stores/slices/notesSlice.ts:265"}
  - {"id":"NOTES-08","requirement":"Offline, a text note is refused with \"You are offline. Love notes need a connection to send.\" when the partner is not already known on the phone, and the text stays in the box. A note delivered more than a minute after it was written shows the time it was written.","priority":"P2","source":"src/stores/slices/notesSlice.ts:1666, src/utils/dateUtils.ts:111, src/components/love-notes/LoveNoteMessage.tsx:93"}
  - {"id":"NOTES-09","requirement":"A text note the server refuses for good shows \"Failed to send · Tap to retry\" with a red outline, and later notes still go out. Retry never creates a second copy; the bin on a failed note opens a dialog saying \"This message failed to send. It will be deleted from this device.\"","priority":"P1","source":"src/stores/slices/notesSlice.ts:1036, src/stores/slices/notesSlice.ts:1993, src/components/love-notes/NoteRemoveConfirmation.tsx:205"}
  - {"id":"NOTES-10","requirement":"The app allows at most 10 online sends or retries per minute; notes queued offline are not counted. An 11th send keeps the text and shows \"Failed to send. Try again.\" under the box; an 11th retry shows the banner \"Rate limit exceeded: Maximum 10 messages per minute\".","priority":"P2","source":"src/stores/slices/notesSlice.ts:1627, src/stores/slices/notesSlice.ts:1672, src/components/love-notes/MessageInput.tsx:181"}
  - {"id":"NOTES-11","requirement":"The picture button accepts one JPEG, PNG or WebP image up to 25 MB; other types or bigger files show an error and are not attached. The attached picture shows a thumbnail with its size and estimated shrunk size, can be removed, and can be sent with or without a caption.","priority":"P1","source":"src/components/love-notes/MessageInput.tsx:88, src/services/imageCompressionService.ts:137, src/components/love-notes/ImagePreview.tsx:121"}
  - {"id":"NOTES-12","requirement":"A picture note needs a connection: offline it is refused before anything shows, the banner gives the reason, and the text and picture stay in the box. Online it appears at once with an \"Uploading...\" overlay, is shrunk to at most 2048 pixels a side as a JPEG at 80% quality, uploaded, then stored and delivered.","priority":"P1","source":"src/stores/slices/notesSlice.ts:1660, src/stores/slices/notesSlice.ts:1807, src/config/images.ts:16"}
  - {"id":"NOTES-13","requirement":"If a picture note's upload or save fails it shows \"Failed to send · Tap to retry\"; Retry reuses the shrunk picture, never makes a second note, and is refused offline. A picture note the database refuses for good goes back to the box with \"Something went wrong and this note couldn't be sent.\"","priority":"P1","source":"src/stores/slices/notesSlice.ts:1830, src/stores/slices/notesSlice.ts:1983, src/stores/slices/notesSlice.ts:1868"}
  - {"id":"NOTES-14","requirement":"The upload service accepts a picture only from a signed-in person, at most 10 uploads per person per minute, at most 5 MB, and only if the file's contents really are a JPEG, PNG, WebP or GIF. It stores the picture in the uploader's own folder and refuses the upload if the limit check itself fails.","priority":"P0","source":"supabase/functions/upload-love-note-image/handler.ts:402, supabase/functions/upload-love-note-image/handler.ts:464, supabase/migrations/20261029000000_love_note_upload_counts.sql:76"}
  - {"id":"NOTES-15","requirement":"The server lets a person send a note only as themselves and only to their currently linked partner; only sender and recipient can read it, and nobody can edit it. Note pictures can be read only by the uploader and their partner, and deleted only by the uploader.","priority":"P0","source":"supabase/migrations/20261128140000_love_notes_reply_day.sql:69, supabase/migrations/20251206024345_remote_schema.sql:255, supabase/migrations/20251205000001_add_love_notes_images.sql:25"}
  - {"id":"NOTES-16","requirement":"While Love Notes is open, the partner's new note appears without a reload, with a short vibration. At the bottom the list follows it; scrolled up, a \"New message\" button appears instead. Only notes from the current partner addressed to this person are accepted.","priority":"P1","source":"src/hooks/useRealtimeMessages.ts:219, src/api/validation/broadcastSchemas.ts:231, src/components/love-notes/MessageList.tsx:365"}
  - {"id":"NOTES-17","requirement":"Under the partner's name the screen shows \"Connected\", \"Reconnecting…\" after a drop (5 tries), then \"Not receiving new notes\". It starts again when the network returns or the sign-in renews and re-reads the thread; the thread also refreshes at signed-in start and on reconnect, keeping older pages and unsent notes.","priority":"P1","source":"src/components/love-notes/LoveNotes.tsx:80, src/hooks/useRealtimeMessages.ts:720, src/stores/slices/notesSlice.ts:866"}
  - {"id":"NOTES-18","requirement":"\"Reply in Love Notes\" on a daily question both partners answered opens Love Notes with a bar, \"Replying to today's question\", showing the question and both picks. The next note sent, text or picture, is attached to that question; the X stops replying; the bar is gone after a reload or sign-out.","priority":"P1","source":"src/components/DailyQuestion/DailyQuestion.tsx:416, src/components/love-notes/NoteReplyBar.tsx:32, src/stores/slices/notesSlice.ts:1699"}
  - {"id":"NOTES-19","requirement":"A reply shows a question box above its bubble with the date, question and both picks as \"You\" and the partner's name; tapping it opens Daily for today's question or Past questions for an earlier one. Back returns to the same place with any half-written note still in the box; a reply whose question no longer exists shows as an ordinary note.","priority":"P2","source":"src/components/love-notes/NoteReplyBox.tsx:95, src/components/love-notes/MessageList.tsx:377, src/stores/slices/notesSlice.ts:661"}
  - {"id":"NOTES-20","requirement":"The bin beside any sent note, the person's own or the partner's, opens \"Remove this message?\"; \"Remove for me\" takes it out of this person's history only, the partner keeps theirs and is not told, and it cannot be undone. It needs a connection; offline or on failure the note stays and the reason shows in the dialog.","priority":"P1","source":"src/components/love-notes/NoteRemoveConfirmation.tsx:210, src/stores/slices/notesSlice.ts:2223, supabase/migrations/20260817000000_love_note_removals.sql:84"}
  - {"id":"NOTES-21","requirement":"While Love Notes is on screen and visible, notes are marked read on the server and the app icon's badge is cleared: on opening, on coming back to the app, when a new partner note arrives, and when the connection returns. The badge number is the count of partner notes newer than the last time the screen was open.","priority":"P1","source":"src/hooks/useLoveNotesReadMarker.ts:53, src/services/loveNotesReadService.ts:21, supabase/migrations/20261101000000_love_notes_read_markers.sql:100"}
  - {"id":"NOTES-22","requirement":"A note's picture shows from the phone if already saved (so it works offline), otherwise it is downloaded and saved; after repeated failures it says \"Failed to load image\". Tapping a picture opens it full screen on a dark background, closed by the X, a tap outside, or Escape; there is no zoom.","priority":"P2","source":"src/components/love-notes/LoveNoteMessage.tsx:263, src/components/love-notes/LoveNoteMessage.tsx:320, src/components/love-notes/FullScreenImageViewer.tsx:91"}
  - {"id":"NOTES-23","requirement":"Signing out clears the thread, half-written note, reply bar and photo list from the screen, and deletes the saved thread, saved photo list and all saved pictures for that account. Unsent text notes stay and are sent when that account signs in again.","priority":"P0","source":"src/stores/slices/authSlice.ts:75, src/stores/slices/authSlice.ts:190, src/services/noteQueue.ts:41"}
  - {"id":"PHOTO-01","requirement":"Opening Photos shows the saved list at once and then refreshes it from the server: both partners' photos, newest first, three per row, with the uploader's initial on each tile and \"N photos · shared with <partner>\". It shows 20 tiles, adds 20 more per scroll, and ends with \"You've reached the end of your memories\".","priority":"P1","source":"src/components/PhotoGallery/PhotoGallery.tsx:94, src/components/PhotoGallery/PhotoGallery.tsx:115, src/components/PhotoGallery/PhotoGallery.tsx:249"}
  - {"id":"PHOTO-02","requirement":"With nothing saved, grey placeholder tiles show until the list arrives; an empty album says \"No photos yet\" with an \"Upload a photo\" button. \"Failed to load photos\" with \"Try Again\" shows only when the read fails and nothing is saved; otherwise the saved list stays.","priority":"P1","source":"src/components/PhotoGallery/PhotoGallery.tsx:177, src/components/PhotoGallery/PhotoGallery.tsx:205, src/stores/slices/photosSlice.ts:462"}
  - {"id":"PHOTO-03","requirement":"Upload opens a dialog: choose a JPEG, PNG or WebP up to 25 MB, see a preview with sizes, add an optional caption of up to 500 characters with a countdown, then Upload. The photo is shrunk, saved, appears first in the album, and the dialog closes itself after 3 seconds; it cannot be closed mid-upload.","priority":"P1","source":"src/components/PhotoUpload/PhotoUpload.tsx:59, src/components/PhotoUpload/PhotoUpload.tsx:192, src/stores/slices/photosSlice.ts:378"}
  - {"id":"PHOTO-04","requirement":"Upload is refused offline with \"You are offline. Photos need a connection to upload.\", and at 95% or more of 1 GB of the person's own photos with \"Storage nearly full (X%) - delete photos to continue\"; from 80% a warning shows. A failed upload shows the error with Retry, which does not create a duplicate.","priority":"P1","source":"src/components/PhotoUpload/PhotoUpload.tsx:88, src/stores/slices/photosSlice.ts:339, src/services/photoService.ts:285"}
  - {"id":"PHOTO-05","requirement":"Tapping a tile opens the photo full screen with \"Photo X of N\", \"Your photo\" or \"Partner photo\", the caption and the date. Arrow buttons, arrow keys or a sideways swipe move between photos; a double tap zooms to 2× and allows dragging; a downward swipe, the X or Escape closes it.","priority":"P2","source":"src/components/PhotoGallery/PhotoViewer.tsx:376, src/components/PhotoGallery/PhotoViewer.tsx:401, src/components/PhotoGallery/PhotoViewer.tsx:702"}
  - {"id":"PHOTO-06","requirement":"A photo's picture shows from the phone if saved, otherwise it is downloaded and saved. Offline and unsaved, the tile says \"Not saved on this device\" and the viewer \"This photo is not saved on this device\"; a failed download shows \"Failed to load photo\" with Retry, retries itself after 2, 10 and 30 seconds, and loads when the connection returns.","priority":"P2","source":"src/hooks/usePhotoImage.ts:108, src/hooks/usePhotoImage.ts:57, src/components/PhotoGallery/PhotoViewer.tsx:649"}
  - {"id":"PHOTO-07","requirement":"Only the person's own photos show a bin in the viewer; \"Delete Photo?\" warns it is permanent. It needs a connection, with the reason shown in the dialog offline; on failure the dialog stays with \"Failed to delete photo. Please try again.\"; on success the photo leaves the album and the phone, and the viewer moves on or closes.","priority":"P1","source":"src/components/PhotoGallery/PhotoViewer.tsx:574, src/components/PhotoGallery/PhotoViewer.tsx:439, src/stores/slices/photosSlice.ts:566"}
  - {"id":"PHOTO-08","requirement":"After each successful list refresh the app downloads every photo not yet saved, newest first, so the album works offline even if never opened. It stops when offline, and on mobile data waits for Wi-Fi unless allowed. When the phone refuses more storage it drops the oldest saved photo pictures, never love-note pictures.","priority":"P2","source":"src/services/photoImageCache.ts:322, src/services/photoImageCache.ts:341, src/services/photoImageCache.ts:262"}
  - {"id":"PHOTO-09","requirement":"Settings shows a Photos row and page only where the browser reports the connection type. The page offers \"Wi-Fi only\" (the default) or \"Any connection\", saved on the tap, kept per device and across sign-out; choosing \"Any connection\" resumes a waiting download.","priority":"P3","source":"src/components/Settings/Settings.tsx:217, src/components/Settings/PhotosPage.tsx:48, src/services/photoDownloadPreference.ts:36"}
  - {"id":"PHOTO-10","requirement":"The server lets a person see their own and their linked partner's photos, add photos only as themselves, and delete only their own; photos cannot be edited. Captions are capped at 500 characters, types at JPEG, PNG and WebP, files at 10 MB, and each file sits in its uploader's own folder.","priority":"P0","source":"supabase/migrations/20260925000000_rls_initplan_photos_users.sql:37, supabase/migrations/20251203190800_create_photos_table.sql:18, supabase/migrations/20251203190800_create_photos_table.sql:85"}
  - {"id":"SHELL-01","requirement":"A floating dock at the bottom of every signed-in screen has five buttons: Home, Daily, Love Notes, Photos, Partner. The current one is tinted and shows its name; the Daily flame is filled orange when the couple's streak says today is done, blue when the streak is frozen, and plain otherwise (including with no partner).","priority":"P1","source":"src/components/Navigation/AppNavigation.tsx:91, src/components/Navigation/AppNavigation.tsx:220, src/stores/dockDailyFlame.ts:20"}
  - {"id":"SHELL-02","requirement":"The header shows the bell on the left, \"My Love\" in the middle and the Settings gear on the right. It is hidden on Settings and on Partner's Past questions page, which draw their own bar.","priority":"P2","source":"src/components/Navigation/AppNavigation.tsx:156, src/App.tsx:993"}
  - {"id":"SHELL-03","requirement":"Where the screen has a side strip on exactly one side at least 44px wide (the folding iPhone), the dock becomes an icon-only column on that side with Settings as a sixth button. The header gear is replaced by an empty space and page content stops at the strip's edge.","priority":"P1","source":"src/hooks/useSideColumn.ts:42, src/components/Navigation/AppNavigation.tsx:144, src/index.css:319"}
  - {"id":"SHELL-04","requirement":"Each screen has its own address (/, /daily, /notes, /photos, /partner, /partner/history, /settings and its pages). Opening or reloading an address opens that screen, any other address opens Home, and the old /mood address opens Daily and is rewritten to /daily. A newly picked screen opens scrolled to its top.","priority":"P1","source":"src/App.tsx:239, src/App.tsx:229, src/App.tsx:776"}
  - {"id":"SHELL-05","requirement":"Home is the bottom of the back history: a screen picked from the dock sits directly on top of Home, so Back from any main screen lands on Home. Tapping the button of the screen you are on adds no history step, and if the step back gets no answer within 1 second the chosen screen opens anyway.","priority":"P1","source":"src/stores/slices/navigationSlice.ts:154, src/stores/slices/navigationSlice.ts:275, src/stores/slices/navigationSlice.ts:300"}
  - {"id":"SHELL-06","requirement":"Settings is a stack of pages: a row opens a page that slides in, has its own address and one back step, and going back restores the previous page's scroll position. Reduce Motion swaps slides for a fade, a large title shrinks into the bar on scroll, and form pages show Cancel instead of the arrow.","priority":"P1","source":"src/components/Settings/stack/SettingsStack.tsx:195, src/components/Settings/stack/SettingsBar.tsx:77, src/components/Settings/stack/SettingsRows.tsx:102"}
  - {"id":"SHELL-07","requirement":"The Settings back arrow goes one step back for a page opened inside the app, and up to the parent page for one opened by link or reload, so it never leaves the app. The first Settings page shows the arrow only in the bottom-dock form and only when opened inside the app.","priority":"P2","source":"src/components/Settings/stack/SettingsStack.tsx:214, src/components/Settings/stack/SettingsStack.tsx:223, src/components/Settings/stack/SettingsStack.tsx:91"}
  - {"id":"SHELL-08","requirement":"A Settings address with no page, or one this device cannot use (Notifications outside the iPhone app; Photos where the device cannot tell mobile data), shows the first Settings page and corrects the address, and those rows are hidden. A reload on a one-field edit page or a New event / New anniversary form shows its parent page instead.","priority":"P2","source":"src/components/Settings/stack/SettingsStack.tsx:152, src/components/Settings/stack/SettingsStack.tsx:165, src/components/Settings/Settings.tsx:369"}
  - {"id":"SHELL-09","requirement":"Tapping the bell opens a list with New and Old tabs, always on New, with \"No new notifications\" / \"No earlier notifications\" when empty. It has no address or back step, and closes on a tap outside (which presses nothing underneath), on a change of screen, or when the app goes to the background.","priority":"P1","source":"src/components/Navigation/NotificationsBell.tsx:323, src/components/Navigation/NotificationsBell.tsx:392, src/components/Navigation/NotificationsBell.tsx:495"}
  - {"id":"SHELL-10","requirement":"The bell shows a red dot while the \"haven't answered\" line shows, an update is ready (iPhone app only), or any line is unread. Unread lines are bold with their own dot; read lines are plain and sit in Old.","priority":"P1","source":"src/components/Navigation/NotificationsBell.tsx:264, src/components/Navigation/NotificationsBell.tsx:344, src/components/Navigation/NotificationsBell.tsx:232"}
  - {"id":"SHELL-11","requirement":"Lines name the partner (or \"Your partner\"; \"Someone\" for a request with no name). Unread love notes and photos are one counted line each (\"sent you 3 love notes\"); every other kind is one line per item, and \"You both answered today's question\" becomes \"…Monday's question\" once that date has passed on the device.","priority":"P2","source":"src/components/Navigation/NotificationsBell.tsx:169, src/components/Navigation/NotificationsBell.tsx:153, supabase/migrations/20261129010000_notification_kinds.sql:416"}
  - {"id":"SHELL-12","requirement":"Only the current partner's lines show; partner requests show whoever sent them, and are the only lines an account with no partner sees. The server applies the same rule, and each person can read only their own notifications and cannot write them directly.","priority":"P0","source":"src/stores/slices/notificationsSlice.ts:332, supabase/migrations/20261129010000_notification_kinds.sql:431, supabase/migrations/20261129000000_notification_history.sql:76"}
  - {"id":"SHELL-13","requirement":"\"You haven't answered today's question\" is pinned at the top of New while a partner is linked and today's answer is missing (an answer waiting to send counts as answered), and from midnight on the device, offline included. Tapping it opens Daily and marks nothing; it stays until the person answers.","priority":"P1","source":"src/stores/dailyUnanswered.ts:28, src/components/Navigation/NotificationsBell.tsx:318, src/components/Navigation/NotificationsBell.tsx:456"}
  - {"id":"SHELL-14","requirement":"Tapping a line closes the list and opens its place: love note → Love Notes, photo → Photos, partner request or acceptance → Partner, event, anniversary or date reminder → Home, nudge → Daily. Both-answered opens Daily, or Past questions at that day once the date has passed; a late answer opens Past questions at that day.","priority":"P1","source":"src/components/Navigation/NotificationsBell.tsx:87, src/components/Navigation/NotificationsBell.tsx:210, src/components/Navigation/NotificationsBell.tsx:296"}
  - {"id":"SHELL-15","requirement":"Lines become read by visiting their place by any route: Photos reads photo lines, Partner reads request and acceptance lines, Daily reads nudge and both-answered lines, Past questions also reads late-answer lines, Love Notes reads love-note lines. Date lines are read only by tapping that one line; opening the list or switching tabs reads nothing.","priority":"P1","source":"src/hooks/useBellVisitReads.ts:30, src/hooks/useLoveNotesReadMarker.ts:53, src/components/Navigation/NotificationsBell.tsx:309"}
  - {"id":"SHELL-16","requirement":"Read state is kept on the server, so a line read on one device is read on all, and only items that arrived up to the moment of the visit are marked. Old keeps the 50 most recently read lines; unread lines are never deleted.","priority":"P2","source":"supabase/migrations/20261129070000_mark_notifications_read_visit_age_and_partner.sql:46, supabase/migrations/20261129010000_notification_kinds.sql:357, supabase/migrations/20261129010000_notification_kinds.sql:497"}
  - {"id":"SHELL-17","requirement":"A visit made offline, or whose request failed, is kept on the phone with its time and sent on the next refresh, so lines that arrived after it stay unread. Offline the covered lines show read at once; a kept visit made with a previous partner (or while unlinked) never reads a new partner's lines.","priority":"P2","source":"src/stores/slices/notificationsSlice.ts:727, src/stores/slices/notificationsSlice.ts:275, supabase/migrations/20261129070000_mark_notifications_read_visit_age_and_partner.sql:63"}
  - {"id":"SHELL-18","requirement":"The bell shows the lines saved on the phone first (offline too), then refreshes on start, on reconnect, on return to the front, on a live signal from the partner, on a push arriving while open, and every 30 seconds while visible. A failed refresh keeps what is shown; sign-out clears the lines and their saved copy.","priority":"P1","source":"src/stores/slices/notificationsSlice.ts:656, src/hooks/useBellListener.ts:70, src/stores/slices/authSlice.ts:272"}
  - {"id":"SHELL-19","requirement":"The server adds a line when a love note is sent, a photo is added, a partner request is sent or accepted, an event or anniversary is added, a nudge is delivered, or the second answer arrives (plus a late-answer line when that question's date has passed for the receiver). Moods, pokes/kisses and the 8 PM reminder add none, and lines appear whatever the push switches say.","priority":"P1","source":"supabase/migrations/20261129010000_notification_kinds.sql:114, supabase/migrations/20261129010000_notification_kinds.sql:278, supabase/migrations/20261129020000_late_answer_notification.sql:84"}
  - {"id":"SHELL-20","requirement":"Date-reminder lines (\"Tomorrow: …\", \"Today: …\", \"In a week: …\", \"In a month: …\") are written by a server job that runs every 5 minutes, at 9:00 in the person's own time zone, for linked couples only. Each is written once per person, text and day, even after a time-zone change.","priority":"P1","source":"supabase/migrations/20261129030000_server_date_reminder_lines.sql:345, supabase/migrations/20261129060000_date_reminder_lines_once.sql:195, supabase/migrations/20261129030000_server_date_reminder_lines.sql:18"}
  - {"id":"SHELL-21","requirement":"A push goes to the receiver of a love note (text, or \"Sent you a picture\"), to the partner when a photo, event or anniversary is added (edits never push), to the person asked when a partner request is sent, and to the asker when it is accepted (a decline sends nothing). The title is the sender's name (\"Your partner\" or \"Someone\" when there is none).","priority":"P1","source":"supabase/functions/send-push/handler.ts:475, supabase/functions/send-push/payload.ts:157, supabase/migrations/20261031040000_push_partner_requests.sql:96"}
  - {"id":"SHELL-22","requirement":"No push is sent when the receiver switched that kind off (request and acceptance share one switch; events and anniversaries share \"Dates\"), when there is no partner, or to oneself; an account that never touched its switches has all on. Each event sends at most one push per device.","priority":"P1","source":"supabase/functions/send-push/handler.ts:657, supabase/functions/send-push/handler.ts:663, supabase/functions/send-push/handler.ts:195"}
  - {"id":"SHELL-23","requirement":"A device not renewed for 30 days, or one Apple reports gone, is dropped from the account's devices. The sender accepts only requests carrying the server's shared secret, and a push problem never blocks the note, photo or answer from being saved.","priority":"P0","source":"supabase/functions/send-push/handler.ts:686, supabase/functions/send-push/handler.ts:628, supabase/migrations/20261031020000_push_moods_photos_interactions.sql:112"}
  - {"id":"SHELL-24","requirement":"In the iPhone app only, the first signed-in start asks for notification permission once; if declined, nothing is registered. Otherwise the device registers on every signed-in start and renews at most every 12 hours on return to the front; a device registering under another account moves to it, and a registration from an ended session is refused.","priority":"P1","source":"src/services/pushNotifications.ts:351, src/services/pushNotifications.ts:387, supabase/migrations/20261102010000_register_push_device_session_check.sql:54"}
  - {"id":"SHELL-25","requirement":"Log out removes this device's registration (online only, waiting at most 3 seconds), unregisters it from Apple, and clears the app's delivered notifications and icon badge, offline too. \"Log out of all devices\" removes every device's registration; switching accounts without logging out clears delivered notifications and the badge.","priority":"P0","source":"src/services/pushNotifications.ts:417, src/services/pushNotifications.ts:506, src/api/auth/actionService.ts:130"}
  - {"id":"SHELL-26","requirement":"Tapping a push opens its place: love note → Love Notes, photo → Photos, partner request or acceptance (and poke/kiss) → Partner, event or anniversary → Home, the daily kinds (and mood) → Daily; a tapped date reminder opens Home. An unrecognised push opens nothing, a tap that launched the app is held until it is ready, and a tap dismisses the welcome screen.","priority":"P1","source":"src/services/pushNotifications.ts:168, src/App.tsx:610, src/services/dateReminders.ts:490"}
  - {"id":"SHELL-27","requirement":"While the app is open, a push shows a banner with sound, except a love note while Love Notes is on screen (sound and badge, no banner) and mood or poke/kiss (badge only). Every push sets the icon badge to the receiver's unread love-note count, 0 included; an older installed app shows badge only.","priority":"P2","source":"ios/App/App/PushPresentationRule.swift:26, supabase/functions/send-push/handler.ts:670, capacitor.config.ts:18"}
  - {"id":"SHELL-28","requirement":"Settings › Notifications (iPhone app with push only) has nine switches — Love notes, Moods, Photos, Pokes and kisses, Dates, Partner requests, Nudges, Evening reminder, Both answered — plus Date reminders where the app supports them. A switch belongs to the account, so it applies on every device; the Settings row reads On, Off or Some (Off when iOS permission is denied), and each person can read and change only their own switches.","priority":"P2","source":"src/components/Settings/NotificationsPage.tsx:67, src/components/Settings/notificationsStatus.ts:75, supabase/migrations/20261031050000_push_preferences.sql:68"}
  - {"id":"SHELL-29","requirement":"The switches show the copy saved on the phone at once, then the server's, and cannot be toggled until one has answered (\"Couldn't load your push settings.\" when neither can). Toggling offline is refused with a message and changes nothing, a failed save shows an error, a switch is locked while saving, and a notice shows when iOS notifications are off.","priority":"P2","source":"src/components/Settings/NotificationsPage.tsx:119, src/components/Settings/NotificationsPage.tsx:154, src/components/Settings/NotificationsPage.tsx:160"}
  - {"id":"SHELL-30","requirement":"On the website a new version never reloads an open page and shows no message. It takes over only when a freshly loaded page of the new version asks and it is the only open window; otherwise it waits until every window is closed.","priority":"P2","source":"src/services/webUpdates.ts:89, src/sw.ts:124, src/sw.ts:133"}
  - {"id":"SHELL-31","requirement":"The iPhone app checks for a new version at launch, on return to the front (at most once a minute) and every 10 minutes while open. It shows \"Downloading update…\" with a percentage that cannot be closed, then applies the update when the app is next backgrounded or relaunched; a failed check leaves the app as it is.","priority":"P1","source":"src/services/nativeUpdates.ts:156, src/services/nativeUpdates.ts:210, src/components/shared/UpdateToast.tsx:77"}
  - {"id":"SHELL-32","requirement":"When the download is ready, \"Update ready — tap to restart\" stays above the dock until tapped or closed, and the bell carries a dot and an \"Update now\" entry. Either opens \"Update now? You may lose what you're doing.\": Yes restarts on the new version, No leaves it for the next backgrounding, and a failed restart closes the dialog and keeps the bell entry.","priority":"P2","source":"src/components/shared/UpdateToast.tsx:54, src/components/shared/UpdateConfirmDialog.tsx:45, src/components/Navigation/NotificationsBell.tsx:476"}
  - {"id":"SHELL-33","requirement":"With no connection a strip under the header (or under Settings' and Past questions' own bar) reads \"Offline — You're offline. Showing saved data, which may be out of date.\" On reconnect it reads \"Connecting… Reconnecting to the network...\" for 1.5 seconds, then disappears; nothing shows while online.","priority":"P1","source":"src/components/shared/NetworkStatusIndicator.tsx:56, src/hooks/useNetworkStatus.ts:26, src/App.tsx:1024"}
  - {"id":"SHELL-34","requirement":"A crash outside a single screen (Home included) shows a full-screen card: \"Something went wrong\", the error text and Try Again. If the error text contains \"Validation failed\" or \"Invalid\" it reads \"Invalid Data Detected\" and adds \"Clear Storage & Reload\", which deletes the app's saved settings on the device and reloads.","priority":"P2","source":"src/components/ErrorBoundary/ErrorBoundary.tsx:47, src/components/ErrorBoundary/ErrorBoundary.tsx:69, src/components/ErrorBoundary/ErrorBoundary.tsx:92"}
  - {"id":"SHELL-35","requirement":"A crash inside any screen other than Home shows a card in the page with the dock still usable: \"Error loading <screen>\", the error text, Try Again and Go Home. While offline it reads \"Can't load this page offline\" instead, and it clears on moving to another screen.","priority":"P2","source":"src/components/ViewErrorBoundary/ViewErrorBoundary.tsx:30, src/components/ViewErrorBoundary/ViewErrorBoundary.tsx:50, src/components/ViewErrorBoundary/ViewErrorBoundary.tsx:129"}
  - {"id":"SHELL-36","requirement":"On the live website (not the iPhone app, not development) the app's files are saved on the device. A page load tries the network first and falls back to the saved app when the network fails or takes over 3 seconds; images and fonts are kept up to 30 days.","priority":"P2","source":"src/sw.ts:85, src/sw.ts:111, src/main.tsx:20"}
---

# Traceability Matrix & Gate Decision - whole app (run `system`)

**Date:** 2026-12-03 · **Commit traced:** `546866c6c17ec220286add173fd62ba66ed4306c` · **Gate type:** story (configured default; no story, epic, release or hotfix target could be resolved, so this run is scoped to `system`)

## Gate Decision: FAIL

**Rationale:** P0 coverage is 33% (required: 100%). 18 critical requirement(s) below FULL coverage.

A FAIL here means behaviours the app has today are not fully proven by an automated test. It does not mean the app is broken: the Tests workflow passed on `bbb2260d`, the commit the mapping was made on.

## PHASE 1: REQUIREMENTS TRACEABILITY

### Coverage oracle

- **Oracle:** 169 behaviours inferred from source (`src/`, `supabase/migrations/`, `supabase/functions/`, `ios/App/`) on 2026-12-03, written without reading any test. Basis `synthetic_requirements`, resolution `synthetic_source`.
- **Confidence: high, by owner approval.** The owner read the 27 P0 items one by one and lowered none, then approved the whole list as the standard without reading each of the other 142 lines. Three lines were reworded after the owner's review (AUTH-01, AUTH-15, AUTH-16).
- **One line was corrected after the second check (AUTH-19).** It said Save is disabled for a name equal to the account's email or "Unknown"; the code enables Save by length (`src/components/Settings/ProfilePage.tsx:129`) and refuses those two names when Save is pressed, which is what the tests establish. The line now says so and stays FULL.
- **Priorities** were inferred with `test-priorities-matrix.md` before any test was read and were not changed afterwards.
- **Commits.** Ledger source references were read at `78cc472b`; the mapping was made and every test citation checked at `bbb2260d`; the P1 second check and a re-check that every cited line still exists ran at `546866c6`. One cited test file changed between the last two (`tests/e2e/offline/needs-a-connection.spec.ts`), so citations into it can be off by a few lines.
- **Left out as unreachable from the UI:** the mood tracker, mood history, partner mood view, Poke/Kiss and interaction history; the custom-message editor reachable only at `/admin`; account creation and password reset; the retired "new question" and "partner picked" pushes; tags on custom messages and photo uploads; GIF love-note pictures; dock count badges.

### How the mapping was done, and how far to trust it

- Ten readers mapped the 169 items to tests, reading assertions and citing each one. A script confirmed that all 996 cited test declarations and their assertion lines exist.
- **The 27 P0 rows and the 88 P1 rows were each checked a second time by independent readers.**
  - Claimed gaps: 81 checked (23 on P0 rows, 58 on P1 rows). 73 confirmed, 8 narrowed, none refuted.
  - Rows first marked FULL: 75 checked (14 P0, 61 P1). 53 held, 21 were lowered to PARTIAL (5 P0, 16 P1) and 1 (AUTH-19) turned out to be a wrongly worded checklist line.
- **The 53 P2 rows and the P3 row had one pass only.** The second pass lowered 21 of 75 rows first marked FULL (28%), so the P2 FULL count is likely high by a similar share. P2 has no threshold of its own; it counts only towards the overall figure.
- Each reader cited up to six tests per item, so the test counts are the tests accepted as evidence, not every test that touches a behaviour.
- **iPhone-shell behaviour** counts as proven only by something that runs native code (`scripts/push-presentation/test.zsh`, `scripts/pushed-streak/test.zsh`, the simulator checks). A unit test that replaces the native plugin with a mock does not establish it. Eight items are below FULL for this reason: AUTH-15, SHELL-25, HOME-29, HOME-30, NOTES-21, SHELL-24, SHELL-26, SHELL-31.

### Coverage Summary

| Priority | Total | FULL | Coverage |
| --- | --- | --- | --- |
| P0 | 27 | 9 | 33% |
| P1 | 88 | 45 | 51% |
| P2 | 53 | 32 | 60% |
| P3 | 1 | 1 | 100% |
| **All** | 169 | 87 | 51% |

Status counts: FULL 87, PARTIAL 80, UNIT-ONLY 1, INTEGRATION-ONLY 0, NONE 1.

| Area | Items | FULL | PARTIAL | NONE or UNIT-ONLY |
| --- | --- | --- | --- | --- |
| Signing in, the account and linking a partner | 30 | 11 | 19 | 0 |
| Home and dates | 30 | 12 | 16 | 2 |
| Daily question, streak and Partner page | 40 | 32 | 8 | 0 |
| Love Notes | 23 | 11 | 12 | 0 |
| Photos | 10 | 2 | 8 | 0 |
| Getting around, the bell, pushes and updates | 36 | 19 | 17 | 0 |

### Gap Analysis

#### Critical Gaps (P0): 18

Every P0 item below FULL.

- **AUTH-01** (PARTIAL): With nobody signed in, every address shows the sign-in screen: email, password, "Sign in" and "Continue with Google". The app has no way to create an account or reset a password.
  - Missing: No test asserts that the sign-in screen has no "forgot password" or "reset password" control (a resetPassword function still exists in src/api/auth/actionService.ts, and a unit test calls it)
- **AUTH-04** (PARTIAL): On the website, "Continue with Google" reads "Redirecting to Google..." and sends the browser to Google, which returns to the app's home address signed in. If the redirect cannot start, the screen shows "Failed to initiate Google sign-in. Please try again."
  - Missing: No test makes the Google redirect fail to start and checks for "Failed to initiate Google sign-in. Please try again."
- **AUTH-11** (PARTIAL): An unreachable server never signs anyone out; only the stored sign-in being removed (a real log out, or the server refusing it) shows the sign-in screen. While the server cannot renew the sign-in, requests fail like a dropped connection, so screens keep their saved data instead of emptying; a device clock ahead of the server's does not end the sign-in either.
  - Missing: No test seeds saved data on a screen, puts the stored sign-in into the cannot-be-renewed state and checks the saved data is still shown. tests/e2e/auth/logout.spec.ts:245-251 proves nobody is signed out and the screen stays, but not that saved data stays.
- **AUTH-13** (PARTIAL): Settings > "Log out" signs out this device only and leads to the sign-in screen. It works with no connection or an unreachable server (the device is still signed out); any other failure shows "Failed to log out. Please try again." and the person stays signed in.
  - Missing: No browser or component test taps "Log out" offline or with the log-out request failing to reach the server and checks the sign-in screen shows; that path is only proven below the screen
- **AUTH-15** (PARTIAL): Signing out deletes the account's data from the device: every saved offline copy and every cached picture; everything held on screen is cleared too. The server keeps everything, so it comes back at the next sign-in. In the iPhone app it also cancels the phone's scheduled date-reminder alerts (the dates themselves stay), removes delivered notifications and the icon badge, and stops pushes to the device.
  - Missing: Nothing runs the iPhone shell: no simulator check shows that after a log out no date-reminder alert is still scheduled, Notification Center and the badge are empty, and pushes stop; the unit tests replace every native plugin with a mock
- **AUTH-16** (PARTIAL): Signing out keeps what has not been sent yet (unsent notes and picks), so the owner can send it at their next sign-in. Device settings are kept, except this device's copy of the couple's anniversaries, which is cleared (the server keeps them).
  - Missing: No test runs the real sign-out with unsent love notes waiting and checks they are still on the device: the love-note test changes the signed-in account by setting the store directly on a notes-only store, so the sign-out clean-up never runs against the note queue.
  - Missing: No test checks that the other saved device settings (such as the theme) are unchanged after sign-out; only the mobile-data photo choice is checked.
- **AUTH-17** (PARTIAL): When a different account signs in on the same device (after a log out, over a live sign-in, or after the first account's sign-in ended unseen), the first account's saved data is deleted and its custom daily messages and favourites leave Home. A server answer for the earlier account that arrives after the change is thrown away.
  - Missing: No component or browser test renders Home after the account change and checks the first account's custom message is not shown; it is checked only as store state (tests/unit/stores/signOutClearsAccountState.test.ts:505-517).
- **AUTH-29** (PARTIAL): Server rule: a person can create a partner request only as themselves, never to themselves, and only one pending request to the same person; they can see only requests they sent or received and cannot edit one directly. The pending-requests list returns only the caller's own pending requests, with the other person's name and email.
  - Missing: No server test tries to create a request in someone else's name and checks it is refused.
  - Missing: No server test creates a second pending request to the same person and checks it is refused.
  - Missing: No server test reads the requests table directly as a third person and checks they see none of another pair's requests (only the list function is tested).
- **AUTH-30** (PARTIAL): Server rule: only the person a request was sent to can accept or decline it, and only while it is pending; accepting is refused if either person already has a partner. Accepting links both accounts and declines every other pending request involving either of them; a new request queues a push and a bell line for the person asked, an acceptance does the same for the asker, and a decline sends nothing.
  - Missing: No server test has a signed-in person who is not the recipient try to decline.
  - Missing: No server test accepts or declines a request that was already accepted or declined and checks it is refused.
  - Missing: No server test accepts a request when the sender or the recipient already has a partner and checks it is refused.
- **HOME-07** (PARTIAL): On sign-out the account's custom messages and favourite marks leave Home (a custom message on screen is removed), its saved copy is deleted from the device, and the next account gets its own.
  - Missing: No component or browser test renders Home after sign-out and the next sign-in and checks the custom message is not shown; only the store value behind it is checked (tests/unit/stores/signOutClearsAccountState.test.ts:517).
- **DAILY-11** (PARTIAL): A pick made offline, or one whose request is lost on the way, is kept on the phone with the moment and time zone it was made in. The card shows "Your pick" and "Waiting for a connection to send your pick." (or "Sending your pick…" when online), never a reveal.
  - Missing: No test asserts the label "Your pick" on the card; every test reads only the chosen option's text, so dropping the label would fail nothing.
- **NOTES-14** (PARTIAL): The upload service accepts a picture only from a signed-in person, at most 10 uploads per person per minute, at most 5 MB, and only if the file's contents really are a JPEG, PNG, WebP or GIF. It stores the picture in the uploader's own folder and refuses the upload if the limit check itself fails.
  - Missing: No test sends a file whose contents are a JPEG, a WebP or a GIF: every accepted upload in the Deno tests and the API tests carries PNG bytes, so the function could stop recognising the other three formats (JPEG is the one the app really sends) and no test would fail.
- **NOTES-15** (PARTIAL): The server lets a person send a note only as themselves and only to their currently linked partner; only sender and recipient can read it, and nobody can edit it. Note pictures can be read only by the uploader and their partner, and deleted only by the uploader.
  - Missing: No server test tries to edit a note (as sender, recipient or anyone) and sees it refused; only the list of policy names is checked.
  - Missing: No server test tries to read a note picture as someone who is neither the uploader nor their partner and sees it refused.
  - Missing: No server test tries to delete a note picture as the partner (or anyone but the uploader) and sees it refused.
- **NOTES-23** (PARTIAL): Signing out clears the thread, half-written note, reply bar and photo list from the screen, and deletes the saved thread, saved photo list and all saved pictures for that account. Unsent text notes stay and are sent when that account signs in again.
  - Missing: No test runs the real sign-out (clearAuth and its deletes) with a note waiting in the send queue and checks the note is still there afterwards
  - Missing: No browser test seeds the saved thread and photo list before the log out (the "copies: 0" check at tests/e2e/auth/logout.spec.ts:494 covers them only by absence), and none reads the saved-pictures store after a log out.
- **PHOTO-10** (PARTIAL): The server lets a person see their own and their linked partner's photos, add photos only as themselves, and delete only their own; photos cannot be edited. Captions are capped at 500 characters, types at JPEG, PNG and WebP, files at 10 MB, and each file sits in its uploader's own folder.
  - Missing: The 10 MB file cap is not tested (nothing reads the bucket's size limit or tries a larger upload)
  - Missing: No test tries to upload, read or delete a stored file in another person's folder; only the overwrite rule's wording is pinned
  - Missing: WebP appears in no test; PNG is accepted only as a set-up insert in browser tests, with no dedicated server test.
- **SHELL-12** (PARTIAL): Only the current partner's lines show; partner requests show whoever sent them, and are the only lines an account with no partner sees. The server applies the same rule, and each person can read only their own notifications and cannot write them directly.
  - Missing: No server test gives a linked account a partner request from someone who is not its partner; the server tests show requests only to accounts with no partner (supabase/tests/database/55_notification_kinds.sql:433).
- **SHELL-23** (PARTIAL): A device not renewed for 30 days, or one Apple reports gone, is dropped from the account's devices. The sender accepts only requests carrying the server's shared secret, and a push problem never blocks the note, photo or answer from being saved.
  - Missing: No test records a daily answer (pick) while the push call raises or the sender is down and checks the answer is still saved.
- **SHELL-25** (PARTIAL): Log out removes this device's registration (online only, waiting at most 3 seconds), unregisters it from Apple, and clears the app's delivered notifications and icon badge, offline too. "Log out of all devices" removes every device's registration; switching accounts without logging out clears delivered notifications and the badge.
  - Missing: Every cited test replaces the native plugins with mocks, so nothing runs the unregister, the removal of delivered notifications or the badge clear (ios/App/App/AppBadge.swift) on the iPhone shell.
  - Missing: No test runs the native half of log out with the device offline.

#### High Priority Gaps (P1 with no coverage): 0

None. Every P1 item has at least partial coverage.

#### P1 items below FULL: 43

- **AUTH-02** (PARTIAL): "Sign in" stays disabled until both fields are filled; an email without the shape of an address shows "Please enter a valid email address" and a password under 6 characters shows "Password must be at least 6 characters", with nothing sent. A wrong email or password shows "Invalid email or password. Please try again.", an unconfirmed address shows "Please confirm your email before signing in.", and any other failure shows the sign-in service's own message or "An unexpected error occurred. Please try again."
  - Missing: "Sign in" disabled while either field is empty is never asserted
  - Missing: The under-6-characters password message, and that nothing is sent, is never asserted
  - Missing: The unconfirmed-email message is never asserted
  - Missing: Showing the sign-in service's own message for any other failure is never asserted
  - Missing: The "An unexpected error occurred. Please try again." message for a thrown failure is never asserted
- **AUTH-05** (PARTIAL): In the iPhone app, "Continue with Google" opens Apple's sign-in sheet instead of leaving the app; closing the sheet or declining at Google returns to the sign-in screen with no error. An installed app from before this feature shows "Google sign-in needs the latest version of the app."
  - Missing: Nothing runs the shell's own NativeAuth plugin: no test shows Apple's sign-in sheet opening in the iPhone app, or its close and callback reaching the web code; every test replaces the plugin with a mock
- **AUTH-21** (PARTIAL): With no partner linked, the Partner tab shows "Connect with Your Partner" only once the server, or a saved server answer, has said there is none; until then it reads "Loading partner information...". If that cannot be found out and nothing is saved, it shows "Couldn't load your partner" (with "Try again" online, or "You're offline. Connect to load your partner."), never the connect screen; Settings > Partner then reads "You aren't linked with a partner yet." with a "Go to Partner" row.
  - Missing: The offline wording of the load-error card ("You're offline. Connect to load your partner.", with no "Try again") is asserted only on Settings > Partner. No test draws the Partner tab offline with nothing saved, so the tab passing its own online state to the card is unchecked.
- **AUTH-22** (PARTIAL): A partner is found only by the full, exact email they sign in with (any letter case): "Find" is disabled until the text looks like an email, runs only when pressed, and editing the box clears the answer. The answer is the account (its name, or the email if no name is chosen) with "Send Request", or "That account is already connected with a partner.", or "No account uses that email..." (also the answer for one's own email), or "Couldn't search just now. Check your connection and try again."
  - Missing: The full sentence "Couldn't search just now. Check your connection and try again." is never asserted: the only check (PartnerConnect.search.test.tsx:149) looks for the words "Couldn't search".
- **AUTH-23** (PARTIAL): "Send Request" adds the person under "Sent Requests" as "Pending" with the date sent and empties the search box; there is no control to withdraw it. It is refused offline ("You are offline. Partner requests need a connection to send."), when the sender already has a partner ("You already have a partner"), and when the same request is already pending ("You already have a pending request to this user").
  - Missing: No test checks that the sent row reads "Pending" or shows the date it was sent.
  - Missing: No test checks the email box is empty after sending; the browser test only checks the found answer has gone.
  - Missing: No test checks that a sent request has no withdraw control.
- **AUTH-26** (PARTIAL): Accept and Decline are refused offline ("You are offline. Partner requests need a connection to accept." / "...to decline."). Accepting when either person already has a partner shows "This request can no longer be accepted: one of you already has a partner."; any other failure shows an error line above the connect heading; "Decline" removes the request from the list.
  - Missing: The server half is proven (a decline marks the row declined, and the pending-requests read omits declined rows), but no browser or component test taps Decline online and checks the row leaves Received Requests, and no store test covers declinePartnerRequest reloading the lists.
- **HOME-01** (PARTIAL): Today's message is picked from the calendar date alone, so the same day always gives the same message on that device. The pool is the 365 built-in messages (put on the device at first start) plus the account's own custom messages that are not drafts, and the pick for each day is remembered on the device.
  - Missing: There are exactly 365 built-in messages
  - Missing: A custom message that is a draft is left out of the daily pick
- **HOME-08** (PARTIAL): The "Together for" card counts up live, every second, from the couple's start date and time (years, days, then hours, minutes and seconds). A linked couple with no start date sees "Not set yet / Set your start date in Settings"; with no partner, or nothing known yet, the card is absent. A tap opens the Together since page.
  - Missing: The count moves on every second
  - Missing: That card's value reads "Not set yet"
- **HOME-11** (PARTIAL): "Upcoming" lists events and anniversaries together, soonest first, two per row, at most 6 cards, with nothing to say more exist. Events show only if dated today or later; an anniversary always shows at its next yearly date; on the same day an event comes before an anniversary.
  - Missing: Cards are laid out two per row
  - Missing: Nothing on screen says more dates exist
- **HOME-13** (PARTIAL): The Upcoming area shows nothing until the first read settles, unless the saved copy is already known to hold no upcoming event. Then it shows "No upcoming events yet.", or "Unable to load events — check your connection, then come back to Home." only when the read failed and there is nothing to show; cards already on screen stay through a failed refresh or while offline.
  - Missing: Cards already on screen stay through a failed refresh: The cited test never has a read fail while cards are on Home (the device is offline, so the saved list is shown without asking); only the decision function (EventCountdown.test.tsx:267) and the store keeping its rows (eventsSlice.test.ts:243) are tested, and no screen test shows cards surviving a failed refresh.
  - Missing: The full sentence "Unable to load events — check your connection, then come back to Home." is never asserted: tests look only for "Unable to load events" (App.eventsSession.test.tsx:684, 843) or for the element.
- **HOME-18** (PARTIAL): The "+" button on Dates asks Event or Anniversary (or Cancel), then opens a form with Cancel and Add. An event needs a name (1 to 100 characters) and a real date, and may have a note (up to 500 characters) and an icon (Calendar, Ring or Plane; Calendar by default). An anniversary needs a name and a real date, with an optional note and no length limits; a successful Add returns to where the form was opened and does not open the new date.
  - Missing: No test types a long name or note into the New anniversary form, so nothing proves that form has no length limits (only the edit page for an existing anniversary name is tested with 300 characters).
- **HOME-20** (PARTIAL): An event's page lists Name, Date, Note and Icon; an anniversary's lists Name, Date and Note. Each row opens a one-field page whose Save is enabled only when the value changed and is valid (event name 1 to 100, event note up to 500, anniversary name not empty, a real date). A save returns one level; offline it is refused with a message; a failure keeps what was typed; leaving without Save discards the edit.
  - Missing: A date field must hold a real date: The cited lines test only the date parser; no test puts an empty or impossible date into the event or anniversary Date page and checks that Save stays off (the Date page tests only try valid dates).
- **HOME-21** (PARTIAL): "Delete event" and "Delete anniversary" ask "Delete this event?" (or "anniversary") first. Offline they are refused before the question, and again on confirm, with "… need a connection to delete." A successful delete returns to the Dates list, a failure shows its reason, and a date the partner already deleted counts as deleted.
  - Missing: No test deletes an anniversary that the partner has already deleted and checks that it leaves the list without an error; only events have that test.
- **HOME-24** (PARTIAL): Together since is a date and a time that cannot be in the future. Either partner can set it and the last save wins. It needs a linked partner ("Link a partner first to set your start date") and a connection ("You are offline. Couple settings need a connection to save."), and its row cannot be opened until the couple's data has loaded.
  - Missing: Without a linked partner the save is refused with "Link a partner first…": The store test shows the save is refused and nothing is sent, but it matches only the words "Link a partner", and no component or e2e test shows the sentence "Link a partner first to set your start date" on the Together since page, so the quoted wording is not pinned.
- **HOME-29** (PARTIAL): The iPhone app schedules reminders at 9:00 local time: "Tomorrow: {name}" the day before every date and "Today: {name}" on the day for everything except events. With Remind me on, it adds "In a month: {name}" and "In a week: {name}". The names are the event's or anniversary's name, "Our anniversary" (the start date each year, never the original day), "Wedding day" then "Wedding anniversary" once it has passed, and "{name} turns {age}" or "You turn {age}"; only the 64 soonest are scheduled.
  - Missing: The planned list is handed to the phone numbered from 1 with its title and time: This is the step where the iPhone actually gets the reminders, and every cited test replaces @capacitor/local-notifications with a mock, and nothing that runs the shell (scripts/sim-driver has the `sim pending` and `sim dates` commands but no check script for date reminders) asserts it.
- **HOME-30** (PARTIAL): The Notifications page in the iPhone app has a "Date reminders" switch ("At 9:00 the day before, and on the day for birthdays and anniversaries."); off cancels every scheduled reminder and on schedules them again. Reminders are rebuilt from the data saved on the phone at sign-in, when notification permission is granted, on each return to the app, and whenever a date or a switch changes. They are left untouched if any needed saved data is missing, are scheduled only when notifications are allowed, are all cancelled on sign-out, and a tapped reminder opens Home.
  - Missing: Turning it off cancels every scheduled reminder: The tests show the web code asks the plugin to cancel ids 1 to 64 and schedule nothing, but that the iPhone's reminders are really gone is not shown: every cited test replaces @capacitor/local-notifications with a mock, and nothing that runs the shell (scripts/sim-driver has the `sim pending` and `sim dates` commands but no check script for date reminders) asserts it.
  - Missing: Turning it on schedules them again: The tests show the web code calls the plugin's schedule again when the saved switch turns on, but that the iPhone really holds the reminders again is not shown: every cited test replaces @capacitor/local-notifications with a mock, and nothing that runs the shell (scripts/sim-driver has the `sim pending` and `sim dates` commands but no check script for date reminders) asserts it.
  - Missing: Reminders are scheduled only when notifications are allowed: The tests show the web code schedules nothing when the plugin answers prompt or denied, but the answer itself and the scheduling both come from a mock: every cited test replaces @capacitor/local-notifications with a mock, and nothing that runs the shell (scripts/sim-driver has the `sim pending` and `sim dates` commands but no check script for date reminders) asserts it.
  - Missing: All reminders are cancelled on sign-out: The tests show sign-out calls the cancel function and that it asks the plugin to cancel ids 1 to 64, but that the iPhone's reminders are really removed is not shown: every cited test replaces @capacitor/local-notifications with a mock, and nothing that runs the shell (scripts/sim-driver has the `sim pending` and `sim dates` commands but no check script for date reminders) asserts it.
  - Missing: A tapped reminder opens Home: The test fires the tap callback by hand on a mocked plugin; on the phone a tap passes through the shell's own Swift notification handler (ios/App/App/PushPresentation.swift) first, and nothing runs that for a date reminder.
- **DAILY-02** (PARTIAL): The server picks the question the first time either partner opens that date, and both partners get the same one. A question the couple wrote that is due comes first; otherwise it is a random one from the 520 built-in questions plus the couple's own already-asked ones, with no repeat until all have been used.
  - Missing: That the pool question is picked at random: the tests only show each question comes up once per cycle, which a fixed order would also pass.
  - Missing: That there are 520 built-in questions: the only count check (43_daily_question_pool.sql, POOL-001) is "at least 500".
- **DAILY-04** (PARTIAL): To answer, tap one of the two options and then "Send my pick"; Send is disabled until an option is chosen and while sending. A pick can never be changed: the server keeps the first one and a repeat just returns it.
  - Missing: The button's words "Send my pick": every test finds the button by its test id and none asserts its label.
- **DAILY-06** (PARTIAL): With only your pick in, you see "Your pick" with its time, "Your half is in. The streak lights up when {partner} answers too.", and a dashed "Waiting on {partner}" card. A partner with no name is called "your partner".
  - Missing: The label "Your pick" over the pick is never checked: every test reads only the option text inside the card (test id daily-my-pick sits on the text, not the label), and no test anywhere looks for the words "Your pick" on the waiting screen.
  - Missing: The waiting card being drawn with a dashed outline is never checked: the one test whose title says "dashed" (DailyQuestion.nudge.test.tsx:104) asserts only the card's words.
- **DAILY-07** (PARTIAL): Once both have picked, the reveal shows "You" and the partner's pick with "Same picks" or "Different picks". "Reply in Love Notes" opens Love Notes with that question attached to the reply.
  - Missing: The label "You" over your own pick on the reveal is never checked: tests read only the option texts (daily-reveal-mine, daily-reveal-partner) and the whole reveal for the two option texts; no test looks for the word "You" there.
- **DAILY-14** (PARTIAL): Today's question saved on the phone shows first, including after a reload, and offline it stays up with no error. With nothing saved it says "Loading today's question…"; a failed load shows the reason with Retry, keeps what is on screen, and never turns into the "link" invitation or undoes a reveal.
  - Missing: No test reads the words of the loading line ("Loading today's question…"); tests only check that the line is present or absent.
- **DAILY-28** (PARTIAL): When the total is higher than this device last celebrated, Daily shows a full-screen +1: the flame turns orange, the number rolls up with "+1", and it says "You and {partner} both answered." with "N days in a row!" and a "See {partner}'s pick" or "Continue" button. It plays once per new total per device (not on reload, a second tab or the Partner page), the first streak a device ever sees is recorded silently, and Reduce Motion shows the end state without movement.
  - Missing: The flame turning orange on the +1 screen: no test reads the ring or its flame (the daily-streak-up-ring element is referenced by no test).
  - Missing: The number rolling up from the old total: tests read only the final number (the component test titled "…plays the overlay rolling to it" asserts the new total at line 167, never the old number leaving), and the screenshots the e2e tests save are not compared with anything.
- **NOTES-06** (PARTIAL): Send is disabled for an empty note with no picture and for text over 1000 characters; a counter appears from 900 characters and "Message is too long (max 1000 characters)" shows over the limit. Web-page code is stripped from the text, and the server itself refuses text over 1000 characters or a note with neither text nor picture.
  - Missing: No test types fewer than 900 characters and checks that no counter shows, so the 900 threshold is not pinned: the only counter checks are at 905 and 955.
- **NOTES-11** (PARTIAL): The picture button accepts one JPEG, PNG or WebP image up to 25 MB; other types or bigger files show an error and are not attached. The attached picture shows a thumbnail with its size and estimated shrunk size, can be removed, and can be sent with or without a caption.
  - Missing: The browser tests run the real check, but only with a PNG it accepts, and one component test pins the picker's accept list; no test hands the real check another type (the only rejection test, MessageInput.test.tsx:214-236, mocks the validator), so the rejection itself is still unproven.
  - Missing: No test proves the 25 MB limit: no file of 25 MB is accepted and none above it is refused anywhere.
  - Missing: No test checks that a rejected file leaves no thumbnail in the box (the one rejection test asserts only the error text).
- **NOTES-12** (PARTIAL): A picture note needs a connection: offline it is refused before anything shows, the banner gives the reason, and the text and picture stay in the box. Online it appears at once with an "Uploading..." overlay, is shrunk to at most 2048 pixels a side as a JPEG at 80% quality, uploaded, then stored and delivered.
  - Missing: No test runs the real shrinking code: no picture is ever checked to come out at most 2048 pixels a side, as a JPEG, at 80% quality. Every store and service test mocks compressImage.
  - Missing: No test checks that the note added on send is marked as uploading, so nothing fails if the "Uploading..." overlay never shows during a real send (the browser test only checks the overlay is gone afterwards).
- **NOTES-13** (PARTIAL): If a picture note's upload or save fails it shows "Failed to send · Tap to retry"; Retry reuses the shrunk picture, never makes a second note, and is refused offline. A picture note the database refuses for good goes back to the box with "Something went wrong and this note couldn't be sent."
  - Missing: Retry reuses the shrunk picture kept with the note: The tests show the failed note keeps the shrunk picture and that a retry uploads again and lands one row, but no assertion anywhere checks that the retry uploads that kept picture or that the picture is not shrunk a second time (the upload and shrink functions are mocks whose arguments and call counts are never checked on a retry).
- **NOTES-16** (PARTIAL): While Love Notes is open, the partner's new note appears without a reload, with a short vibration. At the bottom the list follows it; scrolled up, a "New message" button appears instead. Only notes from the current partner addressed to this person are accepted.
  - Missing: No test checks that a partner's note arriving causes the short vibration (useRealtimeMessages calls playHaptic([30], 'arrival'), and none of its tests look at it).
  - Missing: No test reads the button's visible words "New message": every check finds it by its test id only.
- **NOTES-20** (PARTIAL): The bin beside any sent note, the person's own or the partner's, opens "Remove this message?"; "Remove for me" takes it out of this person's history only, the partner keeps theirs and is not told, and it cannot be undone. It needs a connection; offline or on failure the note stays and the reason shows in the dialog.
  - Missing: No test asserts the dialog title "Remove this message?"
  - Missing: No test asserts the button label "Remove for me" (tests press it by test id)
- **NOTES-21** (PARTIAL): While Love Notes is on screen and visible, notes are marked read on the server and the app icon's badge is cleared: on opening, on coming back to the app, when a new partner note arrives, and when the connection returns. The badge number is the count of partner notes newer than the last time the screen was open.
  - Missing: Marking read clears the app icon badge (iOS shell): The only test replaces the iPhone badge plugin with a mock and asserts the mock was called; nothing runs the native badge code (no simulator script or native test opens Love Notes and reads the app icon's badge).
- **PHOTO-01** (PARTIAL): Opening Photos shows the saved list at once and then refreshes it from the server: both partners' photos, newest first, three per row, with the uploader's initial on each tile and "N photos · shared with <partner>". It shows 20 tiles, adds 20 more per scroll, and ends with "You've reached the end of your memories".
  - Missing: No test asserts the end message's words "You've reached the end of your memories" (only that the marker element is present)
- **PHOTO-02** (PARTIAL): With nothing saved, grey placeholder tiles show until the list arrives; an empty album says "No photos yet" with an "Upload a photo" button. "Failed to load photos" with "Try Again" shows only when the read fails and nothing is saved; otherwise the saved list stays.
  - Missing: No test asserts the heading "Failed to load photos"
  - Missing: No test asserts the button label "Try Again" (the retry button is pressed by test id)
  - Missing: A browser test does cover the empty state (by test id; its words are checked only in PhotoGallery.kit.test.tsx:268 and 274); no browser test shows the grey placeholders or the error state, which the first-frame specs only list as things that must not appear.
- **PHOTO-03** (PARTIAL): Upload opens a dialog: choose a JPEG, PNG or WebP up to 25 MB, see a preview with sizes, add an optional caption of up to 500 characters with a countdown, then Upload. The photo is shrunk, saved, appears first in the album, and the dialog closes itself after 3 seconds; it cannot be closed mid-upload.
  - Missing: The real validator is run in the browser with a JPEG and a PNG it accepts, and the database's own type rule is tested with a refused GIF; the dialog refusing another type through the real validator is not tested (PhotoUpload.validation.test.tsx mocks it), and WebP is never tried.
  - Missing: The 25 MB limit is not tested
  - Missing: The sizes shown in the preview are not asserted
  - Missing: The server's 500-character limit is tested on both sides of the boundary; the dialog's own cap on typing and its "N characters remaining" countdown are asserted nowhere (searched for "characters remaining", maxLength and 500 in the dialog's tests).
  - Missing: The real shrinking of the photo is not tested (the compressor is always mocked)
  - Missing: No browser test completes an upload and sees the photo first in the album
- **PHOTO-04** (PARTIAL): Upload is refused offline with "You are offline. Photos need a connection to upload.", and at 95% or more of 1 GB of the person's own photos with "Storage nearly full (X%) - delete photos to continue"; from 80% a warning shows. A failed upload shows the error with Retry, which does not create a duplicate.
  - Missing: How full storage is (1 GB, the person's own photos) is never computed in a test: checkStorageQuota is mocked everywhere
  - Missing: The 95% boundary is not pinned (only 97% is tried; 94% and 95% are not)
  - Missing: The 80% boundary is not pinned (85% and 87% are tried) and the warning banner in the dialog is never rendered in a test
  - Missing: No browser test covers a failed upload followed by Retry
- **PHOTO-07** (PARTIAL): Only the person's own photos show a bin in the viewer; "Delete Photo?" warns it is permanent. It needs a connection, with the reason shown in the dialog offline; on failure the dialog stays with "Failed to delete photo. Please try again."; on success the photo leaves the album and the phone, and the viewer moves on or closes.
  - Missing: No test opens the partner's photo and checks the bin is absent
  - Missing: No test asserts the dialog's warning that the delete is permanent ("This photo will be permanently deleted. This action cannot be undone.")
  - Missing: No browser test deletes a photo while online
- **SHELL-03** (PARTIAL): Where the screen has a side strip on exactly one side at least 44px wide (the folding iPhone), the dock becomes an icon-only column on that side with Settings as a sixth button. The header gear is replaced by an empty space and page content stops at the strip's edge.
  - Missing: Page content stops at the strip's edge: no test at any level measures a page's content against the column; the rule lives in src/index.css (--dock-left / --dock-right) and nothing asserts the resulting layout
- **SHELL-05** (PARTIAL): Home is the bottom of the back history: a screen picked from the dock sits directly on top of Home, so Back from any main screen lands on Home. Tapping the button of the screen you are on adds no history step, and if the step back gets no answer within 1 second the chosen screen opens anyway.
  - Missing: If the step back gets no answer within the wait (WALK_TIMEOUT_MS, 1000 ms in the source) the chosen screen is landed anyway: The store test swallows the step back, advances a fake clock and asserts the chosen screen is landed, but it advances by the app's own timeout constant, so the 1 second figure is never asserted and any other value would pass.
- **SHELL-10** (PARTIAL): The bell shows a red dot while the "haven't answered" line shows, an update is ready (iPhone app only), or any line is unread. Unread lines are bold with their own dot; read lines are plain and sit in Old.
  - Missing: Unread lines are drawn bold and read lines plain: no test asserts the weight of an ordinary line (font-semibold / font-normal at src/components/Navigation/NotificationsBell.tsx:344); only the pinned "haven't answered" line's bold text is asserted (NotificationsBell.pinned.test.tsx:176)
- **SHELL-18** (PARTIAL): The bell shows the lines saved on the phone first (offline too), then refreshes on start, on reconnect, on return to the front, on a live signal from the partner, on a push arriving while open, and every 30 seconds while visible. A failed refresh keeps what is shown; sign-out clears the lines and their saved copy.
  - Missing: The bell on screen shows the lines saved on the phone first, offline too: only the store is asserted (tests/unit/stores/notificationsSlice.bell.test.ts:120, 122: the saved copy is loaded offline with no server call); no component or e2e test opens the app offline, or before the server answers, and looks at the bell
  - Missing: After a failed refresh the bell on screen keeps what is shown: only the store is asserted (tests/unit/stores/notificationsSlice.bell.test.ts:151, 152); no component or e2e test fails the read and looks at the bell
- **SHELL-19** (PARTIAL): The server adds a line when a love note is sent, a photo is added, a partner request is sent or accepted, an event or anniversary is added, a nudge is delivered, or the second answer arrives (plus a late-answer line when that question's date has passed for the receiver). Moods, pokes/kisses and the 8 PM reminder add none, and lines appear whatever the push switches say.
  - Missing: No test inserts a mood, a poke, a kiss or an 8 PM reminder and checks that no line is added (55_notification_kinds.sql:80 only lists the notification triggers by name).
  - Missing: No test turns a receiver's push switch off and checks the line is still added.
- **SHELL-24** (PARTIAL): In the iPhone app only, the first signed-in start asks for notification permission once; if declined, nothing is registered. Otherwise the device registers on every signed-in start and renews at most every 12 hours on return to the front; a device registering under another account moves to it, and a registration from an ended session is refused.
  - Missing: The first signed-in start asks for notification permission, and never again once answered: Every cited check counts calls on a stand-in for the push plugin; nothing runs the real iPhone app and checks the permission alert is asked on the first signed-in start and not again (the simulator script check-pushed-streak.zsh only checks that a token ends up registered).
  - Missing: If declined, nothing is registered: Only checked against a stand-in plugin told to answer "denied"; no run of the real iPhone app declines the alert and checks that no device row appears (the driver has "sim signin --decline-push", but no script uses it).
- **SHELL-26** (PARTIAL): Tapping a push opens its place: love note → Love Notes, photo → Photos, partner request or acceptance (and poke/kiss) → Partner, event or anniversary → Home, the daily kinds (and mood) → Daily; a tapped date reminder opens Home. An unrecognised push opens nothing, a tap that launched the app is held until it is ready, and a tap dismisses the welcome screen.
  - Missing: A tapped push opens that view and its URL: The tap is hand-made in both tests (a stand-in plugin's listener called directly, and a stand-in push service inside App); no test taps a real notification in the iPhone app and checks which screen opens (check-pushed-streak.zsh taps a banner but only reads the dock's flame).
  - Missing: A tapped date reminder opens Home: The local-notifications plugin is a stand-in and the tap is hand-made; nothing schedules and taps a real date reminder in the iPhone app and checks Home opens.
  - Missing: A tap that arrives before the app is listening is held and delivered once: The tests show the web code holding a tap between its own listener and the app subscribing, but a tap that launched the app must first be kept by the native plugin until that listener exists, and nothing runs the real app to show a cold-start tap arriving.
  - Missing: A tap dismisses the welcome screen: The App test calls a stand-in push service's tap handler directly; the splash going away on that call is real, but no test shows a real notification tap in the iPhone app reaching it.
- **SHELL-31** (PARTIAL): The iPhone app checks for a new version at launch, on return to the front (at most once a minute) and every 10 minutes while open. It shows "Downloading update…" with a percentage that cannot be closed, then applies the update when the app is next backgrounded or relaunched; a failed check leaves the app as it is.
  - Missing: The iPhone app checks for a new version at launch; the website never does: The website half holds (no updater loaded, no request), but the iPhone half is tested by calling the start function directly with the Capgo plugin as a stand-in: no test shows the app calls it at launch (src/main.tsx:21 has no test) and nothing runs the real shell.
  - Missing: A downloaded build is queued so it applies at the next backgrounding or relaunch: The tests only see the web code hand the downloaded build to a stand-in plugin (next()); the swap at the next backgrounding or relaunch is done by the native plugin, and nothing runs the real iPhone app to show it.
- **SHELL-33** (PARTIAL): With no connection a strip under the header (or under Settings' and Past questions' own bar) reads "Offline — You're offline. Showing saved data, which may be out of date." On reconnect it reads "Connecting… Reconnecting to the network..." for 1.5 seconds, then disappears; nothing shows while online.
  - Missing: No test checks the words "Connecting..." and "Reconnecting to the network..." on the strip.
  - Missing: No test pins the reconnecting state to 1.5 seconds; the hook test runs every timer rather than stepping the clock.
  - Missing: No test checks the strip under the Past questions page's own bar.

#### Medium Priority Gaps (P2 with no coverage): 1

- **HOME-05** (NONE): While the message is not ready Home shows "Loading your daily message...". After 10 seconds, or on a start-up error, it shows "Failed to load message" (or the error) with a Retry button that runs start-up again.
  - Missing: While the message is not ready Home shows "Loading your daily message..."
  - Missing: After 10 seconds it shows "Failed to load message" with a Retry button
  - Missing: On a start-up error it shows the error with a Retry button
  - Missing: Retry runs start-up again

#### P2 items below FULL (other than the above): 20

- **AUTH-09** (PARTIAL): After sign-in (and the name step), a "Welcome to Your App" screen with falling hearts shows on a device's first open, and again whenever 60 minutes have passed since "Continue" was last pressed on it. Settings > "Replay welcome message" shows it again without restarting the 60 minutes, and tapping a push notification skips it.
  - Missing: No test presses "Continue" and then checks that the time was saved or that a reopen inside 60 minutes skips the welcome screen; the 60-minute edge itself (59 against 60 minutes) is not tested either
- **AUTH-20** (PARTIAL): Offline, "Save" is refused with "You are offline. Name changes need a connection to save." (or "Profile changes" for the birthday) and nothing changes. A failed save shows its reason (an unreachable server reads "Couldn't reach the server. Check your connection and try again.") and keeps what was typed; leaving without "Save" discards the edit, and a reload on either page shows the page above it.
  - Missing: No test saves a name or birthday with the server unreachable and checks the page reads "Couldn't reach the server. Check your connection and try again."; the sentence is not asserted as text anywhere in the tests.
- **AUTH-24** (PARTIAL): Requests received are listed with the sender's name (or email), the date, and "Accept" and "Decline". The sent and received lists load only while online, and a failed load shows no requests at all instead of an error.
  - Missing: The email shown for a sender with no chosen name is asserted only on the Sent list, not the Received list.
  - Missing: No test checks the date on a received request.
  - Missing: No test draws the screen after a failed load: only the service answering empty lists is tested, not that no list and no error line appear.
- **AUTH-27** (PARTIAL): Once linked, the Partner tab is headed with the partner's name ("Partner" if they never chose one), and Settings > Partner shows their Name, Email and, when known, "Linked since", all read-only. These show from the saved copy offline and after a failed refresh, and nowhere is there a way to unlink.
  - Missing: No test checks that the linked Partner tab has no unlink control; the absence of any button is asserted only for the Settings > Partner card.
- **HOME-02** (PARTIAL): The message card shows a category label (Why I Love You, Beautiful Memory, Daily Affirmation, Our Future, Special Message), the text, a heart button, a share button and the hint "Swipe left or right to see other messages". Share opens the phone's share sheet; where there is none it copies the text and shows "Message copied to clipboard!".
  - Missing: The other four labels (Beautiful Memory, Daily Affirmation, Our Future, Special Message) show for their categories
  - Missing: A share button shows on the card
  - Missing: The hint "Swipe left or right to see other messages" shows
  - Missing: Share opens the phone's share sheet
  - Missing: Where there is no share sheet, Share copies the text and shows "Message copied to clipboard!"
- **HOME-03** (UNIT-ONLY): Swiping left (or the left arrow key) shows the previous day's message, and swiping right goes back toward today. You can go back at most 30 days, never earlier than the couple's start date, never past today, and reopening the app returns to today.
  - Missing: Swiping left shows the previous day's message
  - Missing: The left arrow key shows the previous day's message
  - Missing: Swiping right goes back toward today
  - Missing: You can never go forward past today
  - Missing: Reopening the app returns to today
- **HOME-04** (PARTIAL): Tapping the heart saves or removes a favourite on the account (server first), fills the heart and follows the account to other devices; favourites are private to the person. Offline it is refused with "You are offline. Favorites need a connection to save." beside the buttons and the heart does not change; any other failure shows its reason there until the message changes.
  - Missing: A real offline tap produces exactly "You are offline. Favorites need a connection to save."
  - Missing: Any other failure shows its reason beside the buttons
  - Missing: The failure message stays until the message changes
- **HOME-12** (PARTIAL): An event card shows its icon, name, note, days left and live clock, reads "Today!" highlighted on the day, and removes itself at the next local midnight so the next date takes its place without a reload. An anniversary card does the same but never retires, and on its day plays a 3-second sparkle animation once.
  - Missing: An anniversary card never retires: after its day it counts to next year
  - Missing: On its day an anniversary card plays a 3-second sparkle animation once
- **HOME-15** (PARTIAL): Events and anniversaries are re-read on every arrival at Home or the Dates list and whenever the connection changes. They are also re-read when the partner adds, edits or deletes one while both are online, when the app returns to the front (at most every 30 seconds), and after the live connection re-joins.
  - Missing: They are re-read when the partner adds, edits or deletes one while both are online
- **HOME-23** (PARTIAL): If the partner deletes a date while its page or one of its field pages is open, the page goes back to the Dates list once the server confirms it is gone. Saving an edit to a date that is already gone shows an error and removes it from every list.
  - Missing: No test opens an anniversary field page (Name, Date or Note), removes the anniversary, and checks the page goes back to the Dates list.
  - Missing: No test checks that an error is shown on screen when an edit is saved to a date that is already gone; the tests check only that the save reports a failure and the date leaves the lists.
- **DAILY-30** (PARTIAL): Every 25 answered-together days, a milestone screen follows the +1: a flaming heart, the total, "You and {partner} have answered together on {total} days.", and "New badge unlocked" with four badges (25 to 100, then 125 to 200, and so on). It shows once per milestone per device, and if the +1 was cut short it shows by itself the next time Daily opens.
  - Missing: The words "New badge unlocked" on the milestone screen: no test reads them (the text appears only in src/components/DailyQuestion/Milestone.tsx line 92).
- **NOTES-02** (PARTIAL): A spinner shows only when nothing is saved yet, and an empty thread says "No messages to show". If loading fails or the phone is offline, notes on screen stay with no error banner; an empty thread shows the reason in a banner with a Dismiss button.
  - Missing: No test finds the Dismiss button in the banner or taps it and sees the banner go: the only two mentions check that it is absent (offline-copy:144) or that its word is not read out as part of the alert (realtimeStatus:245).
- **NOTES-22** (PARTIAL): A note's picture shows from the phone if already saved (so it works offline), otherwise it is downloaded and saved; after repeated failures it says "Failed to load image". Tapping a picture opens it full screen on a dark background, closed by the X, a tap outside, or Escape; there is no zoom.
  - Missing: No test asserts the full-screen view's dark background
  - Missing: No test asserts there is no zoom (no control and no double-tap or pinch zoom)
  - Missing: No browser test opens and closes the full-screen picture
- **PHOTO-05** (PARTIAL): Tapping a tile opens the photo full screen with "Photo X of N", "Your photo" or "Partner photo", the caption and the date. Arrow buttons, arrow keys or a sideways swipe move between photos; a double tap zooms to 2× and allows dragging; a downward swipe, the X or Escape closes it.
  - Missing: "Partner photo" on the partner's photo is not asserted
  - Missing: The caption and the date in the viewer are not asserted
  - Missing: Moving between photos with the arrow buttons is not tested
  - Missing: Moving with the arrow keys is not tested
  - Missing: The sideways swipe is not tested
  - Missing: Double-tap zoom to 2× and dragging are not tested
  - Missing: Closing by a downward swipe is not tested
  - Missing: Closing by the X is not tested
- **PHOTO-06** (PARTIAL): A photo's picture shows from the phone if saved, otherwise it is downloaded and saved. Offline and unsaved, the tile says "Not saved on this device" and the viewer "This photo is not saved on this device"; a failed download shows "Failed to load photo" with Retry, retries itself after 2, 10 and 30 seconds, and loads when the connection returns.
  - Missing: The 2, 10 and 30 second delays are not pinned: the tests read the delays from the source constant ERROR_RETRY_DELAYS_MS, so they pass with any values
- **SHELL-17** (PARTIAL): A visit made offline, or whose request failed, is kept on the phone with its time and sent on the next refresh, so lines that arrived after it stay unread. Offline the covered lines show read at once; a kept visit made with a previous partner (or while unlinked) never reads a new partner's lines.
  - Missing: Offline, the bell on screen shows the covered lines read at once: only the store's state is asserted (tests/unit/stores/notificationsSlice.bell.reads.test.ts:247, 271); no component or e2e test looks at the bell's dot or list while the device is still offline (the e2e test at tests/e2e/notes/notification-bell.spec.ts:260 checks the bell only after the connection returns)
- **SHELL-27** (PARTIAL): While the app is open, a push shows a banner with sound, except a love note while Love Notes is on screen (sound and badge, no banner) and mood or poke/kiss (badge only). Every push sets the icon badge to the receiver's unread love-note count, 0 included; an older installed app shows badge only.
  - Missing: No test checks that an installed app without the banner rule falls back to badge only (the presentationOptions setting in capacitor.config.ts).
- **SHELL-34** (PARTIAL): A crash outside a single screen (Home included) shows a full-screen card: "Something went wrong", the error text and Try Again. If the error text contains "Validation failed" or "Invalid" it reads "Invalid Data Detected" and adds "Clear Storage & Reload", which deletes the app's saved settings on the device and reloads.
  - Missing: No test taps "Clear Storage & Reload" and checks the saved settings are deleted and the page reloads.
  - Missing: No test uses an error whose text contains "Invalid" without "Validation failed".
  - Missing: No test crashes Home (or anything outside a single screen) in the running app and checks this card appears; the card is only rendered on its own.
- **SHELL-35** (PARTIAL): A crash inside any screen other than Home shows a card in the page with the dock still usable: "Error loading <screen>", the error text, Try Again and Go Home. While offline it reads "Can't load this page offline" instead, and it clears on moving to another screen.
  - Missing: No test puts the device offline (navigator.onLine false) with an ordinary screen crash and checks the offline wording; only a failed file load is tested.
- **SHELL-36** (PARTIAL): On the live website (not the iPhone app, not development) the app's files are saved on the device. A page load tries the network first and falls back to the saved app when the network fails or takes over 3 seconds; images and fonts are kept up to 30 days.
  - Missing: No test checks the 30-day limit for saved images and fonts; the expiry setting is replaced by an empty stand-in in every service worker test.
  - Missing: No test checks that the saved-files worker is registered only on the live website and not in the iPhone app or in development (the choice made in src/main.tsx).

#### Low Priority Gaps (P3): 0

None.

### Coverage Heuristics Findings

- **Endpoint coverage gaps (3):** AUTH-26, PHOTO-03, PHOTO-04
- **Auth/authz negative-path gaps (1):** PHOTO-07
- **Happy-path-only items (5):** AUTH-04, AUTH-24, AUTH-30, HOME-02, HOME-05
- **UI journeys with no E2E assertion (21):** AUTH-05, AUTH-08, AUTH-16, AUTH-18, HOME-02, HOME-03, HOME-05, HOME-28, HOME-30, DAILY-09, NOTES-06, NOTES-08, NOTES-10, NOTES-20, NOTES-22, PHOTO-02, PHOTO-03, PHOTO-05, PHOTO-07, SHELL-27, SHELL-34
- **UI states missing coverage (12):** AUTH-02, AUTH-04, AUTH-11, AUTH-13, AUTH-23, AUTH-24, HOME-03, HOME-05, PHOTO-05, SHELL-03, SHELL-17, SHELL-18

These five lists come from the first readers' per-item flags and were not revised by the second check.

### Coverage by Test Level

| Level | Tests accepted as evidence | Items they cover |
| --- | --- | --- |
| E2E | 211 | 130 |
| API (incl. pgTAP) | 106 | 49 |
| Component | 344 | 122 |
| Unit | 225 | 92 |
| Live | 0 | 0 |

886 unique tests in 290 files were accepted as evidence; none is skipped, fixme or pending. 31 tests that name a behaviour without establishing it were rejected and are listed under their item.

### Quality Assessment and Duplicate Coverage

Not assessed in this run. Test quality was reviewed on 2026-12-02 (`_bmad-output/test-artifacts/test-review/`), and epic 17 (Test Review Fixes, December 2026) carries those fixes. Duplicate coverage across levels was not analysed.

### Traceability Recommendations

- **URGENT:** Run /bmad-tea-automate for 18 P0 requirements: red mode where behavior is missing; expand mode where behavior exists but tests are incomplete (AUTH-01, AUTH-04, AUTH-11, AUTH-13, AUTH-15, AUTH-16, AUTH-17, AUTH-29, AUTH-30, HOME-07, DAILY-11, NOTES-14, NOTES-15, NOTES-23, PHOTO-10, SHELL-12, SHELL-23, SHELL-25)
- **MEDIUM:** Complete coverage for 80 partially covered requirements (all 80 items)
- **HIGH:** Add API tests for 3 uncovered endpoint(s) (AUTH-26, PHOTO-03, PHOTO-04)
- **HIGH:** Add negative-path auth/authz tests for 1 requirement(s) (PHOTO-07)
- **MEDIUM:** Add error/edge scenario tests for 5 happy-path-only criterion/criteria (AUTH-04, AUTH-24, AUTH-30, HOME-02, HOME-05)
- **HIGH:** Add E2E or component coverage for 21 inferred UI journey(s) (AUTH-05, AUTH-08, AUTH-16, AUTH-18, HOME-02, HOME-03, HOME-05, HOME-28, HOME-30, DAILY-09, NOTES-06, NOTES-08, NOTES-10, NOTES-20, NOTES-22, PHOTO-02, PHOTO-03, PHOTO-05, PHOTO-07, SHELL-27, SHELL-34)
- **MEDIUM:** Add loading/empty/error/permission state coverage for 12 UI journey(s) (AUTH-02, AUTH-04, AUTH-11, AUTH-13, AUTH-23, AUTH-24, HOME-03, HOME-05, PHOTO-05, SHELL-03, SHELL-17, SHELL-18)
- **LOW:** Run /bmad-tea-test-review to assess test quality
- **MEDIUM:** Promote inferred journeys into formal acceptance criteria when the team confirms they reflect intended behavior (all 169 items)

### Detailed Mapping

### Signing in, the account and linking a partner

#### AUTH-01 (P0): With nobody signed in, every address shows the sign-in screen: email, password, "Sign in" and "Continue with Google". The app has no way to create an account or reset a password.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Browser tests show the sign-in screen with its four controls at the home address, a deep address and callback addresses, and (since commit 5918f473, which landed during this trace) that the account line and its button are gone. Nothing checks that no password-reset control exists.
- **Stated behaviours:**
  - ✅ With nobody signed in, the home address shows the sign-in screen
  - ✅ A deep address (/settings/profile) and a callback address also show the sign-in screen when signed out
  - ✅ The screen has an email field and a password field
  - ✅ The screen has a "Sign in" button
  - ✅ The screen has a "Continue with Google" button
  - ✅ The screen offers no way to create an account: no "Need an account" line, no "Contact admin" button, nothing under the card
  - ❌ The screen offers no way to reset a password
- **Tests:**
  - `tests/e2e/auth/login.spec.ts:25` (e2e) [P0] should display login screen when not authenticated
    - `tests/e2e/auth/login.spec.ts:32`: signed out at / shows the sign-in screen
  - `tests/e2e/auth/google-oauth.spec.ts:15` (e2e) [P0] should display Google sign-in button on login screen
    - `tests/e2e/auth/google-oauth.spec.ts:22`: the Google button is visible
    - `tests/e2e/auth/google-oauth.spec.ts:23`: it reads "Continue with Google"
  - `tests/e2e/auth/login-kit.spec.ts:51` (e2e) [P1] should draw the Sign in screen, card, fields and buttons on kit surfaces in ${colorScheme}
    - `tests/e2e/auth/login-kit.spec.ts:63`: the Email field is on the screen
    - `tests/e2e/auth/login-kit.spec.ts:73`: the submit button reads "Sign in"
    - `tests/e2e/auth/login-kit.spec.ts:62`: the card holds "Continue with Google"
  - `tests/e2e/auth/login-kit.spec.ts:92` (e2e) [P1] should offer no account or sign-up line in ${colorScheme}
    - `tests/e2e/auth/login-kit.spec.ts:96`: the sign-in screen has no "Need an account" text
    - `tests/e2e/auth/login-kit.spec.ts:97`: there is no "Contact admin" button
  - `tests/e2e/auth/logout.spec.ts:258` (e2e) [P1] /settings/profile keeps its page through sign-in
    - `tests/e2e/auth/logout.spec.ts:60`: opened signed out at /settings/profile, the sign-in screen is what shows (helper signInAgain, called at line 264)
  - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:124` (component) renders the OR divider and no sign-up line under the card
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:131`: no "Need an account" text
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:132`: no "Contact admin" button
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:133`: nothing is drawn under the sign-in card
- **Gaps:**
  - Missing: No test asserts that the sign-in screen has no "forgot password" or "reset password" control (a resetPassword function still exists in src/api/auth/actionService.ts, and a unit test calls it)
- **Recommendation:** (component) Given the sign-in screen rendered signed out, when its buttons and links are listed, then the only ones are Sign in and Continue with Google, and none is named forgot password or reset password.

---

#### AUTH-02 (P1): "Sign in" stays disabled until both fields are filled; an email without the shape of an address shows "Please enter a valid email address" and a password under 6 characters shows "Password must be at least 6 characters", with nothing sent. A wrong email or password shows "Invalid email or password. Please try again.", an unconfirmed address shows "Please confirm your email before signing in.", and any other failure shows the sign-in service's own message or "An unexpected error occurred. Please try again."

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Component tests establish the email-shape message with nothing sent and the wrong-credentials message; the browser test only checks that an error box appears. The disabled button, the password-length message, the unconfirmed message and both fallback messages have no test.
- **Stated behaviours:**
  - ❌ "Sign in" stays disabled until both fields are filled
  - ✅ An email without the shape of an address shows "Please enter a valid email address" and nothing is sent
  - ❌ A password under 6 characters shows "Password must be at least 6 characters" and nothing is sent
  - ✅ A wrong email or password shows "Invalid email or password. Please try again."
  - ❌ An unconfirmed address shows "Please confirm your email before signing in."
  - ❌ Any other failure from the sign-in service shows the service's own message
  - ❌ An unexpected failure shows "An unexpected error occurred. Please try again."
- **Tests:**
  - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:155` (component) shows a validation error in the card on the kit failure surface, with a danger ring
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:167`: an email with no dotted domain shows "Please enter a valid email address"
  - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:269` (component) retires the callback notice on the next sign-in attempt, even one that fails validation
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:279`: the email message shows
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:281`: the sign-in call was never made for the badly shaped email
  - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:196` (component) maps invalid credentials to the friendly message on the kit
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:203`: the service answer "Invalid login credentials" shows "Invalid email or password. Please try again."
  - `tests/e2e/auth/login.spec.ts:35` (e2e) [P0] should show error message for invalid credentials
    - `tests/e2e/auth/login.spec.ts:62`: in the browser, a 400 invalid_grant answer from the token endpoint shows the error box (its words are not checked)
- **Gaps:**
  - Missing: "Sign in" disabled while either field is empty is never asserted
  - Missing: The under-6-characters password message, and that nothing is sent, is never asserted
  - Missing: The unconfirmed-email message is never asserted
  - Missing: Showing the sign-in service's own message for any other failure is never asserted
  - Missing: The "An unexpected error occurred. Please try again." message for a thrown failure is never asserted
- **Recommendation:** (component) Given the sign-in screen, when a field is empty then Sign in is disabled; when the password is 5 characters then "Password must be at least 6 characters" shows and no sign-in call is made; when the service answers "Email not confirmed" then "Please confirm your email before signing in." shows; when it answers another message that message shows; and when the call throws then "An unexpected error occurred. Please try again." shows.

---

#### AUTH-03 (P1): After an accepted sign-in from the sign-in screen, that screen stays up reading "Signing in..." until the streak, the person's own profile and their partner have each answered or failed, or 1.5 seconds have passed; then the app opens. Reopening the app while already signed in, and a return from Google on the website, skip this wait.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Browser frame recordings and component tests establish the "Signing in..." hold, the three-read condition, the 1.5 second cap and the no-wait start-up path that a reopen and a Google return both take.
- **Stated behaviours:**
  - ✅ After an accepted sign-in the sign-in screen stays up reading "Signing in..." and no other screen shows in between
  - ✅ The app opens only once the streak, own-profile and partner reads have each answered or failed (one or two is not enough)
  - ✅ If the reads never answer, the app opens after 1.5 seconds
  - ✅ Reopening the app while already signed in skips the wait
  - ✅ A return from Google on the website skips the wait (it arrives as a session notification while the start-up screen is up, the same path as a reopen)
- **Tests:**
  - `tests/e2e/auth/sign-in-first-frame.spec.ts:153` (e2e) [P1] is the login screen on "Signing in..." until Home opens with the orange dock fire
    - `tests/e2e/auth/sign-in-first-frame.spec.ts:169`: every recorded frame from the tap is the sign-in screen on "Signing in..." or Home (helper assertions at lines 133 and 135)
    - `tests/e2e/auth/sign-in-first-frame.spec.ts:167`: Home opens once the held reads are released
  - `tests/e2e/auth/sign-in-first-frame.spec.ts:214` (e2e) [P1] reads that never answer open the app about 1.5 s after the token response, and the fire and names fill in on release
    - `tests/e2e/auth/sign-in-first-frame.spec.ts:240`: Home is not drawn before about 1.5 s after the token response
    - `tests/e2e/auth/sign-in-first-frame.spec.ts:241`: Home is drawn soon after 1.5 s with no read answered
    - `tests/e2e/auth/sign-in-first-frame.spec.ts:244`: until then the button read "Signing in..."
  - `tests/unit/App.signInWait.test.tsx:207` (component) keeps the login screen on "Signing in..." until the three reads settle, then opens the app
    - `tests/unit/App.signInWait.test.tsx:215`: the sign-in screen stays on "Signing in..." after the session arrives
    - `tests/unit/App.signInWait.test.tsx:219`: one read failing is not enough
    - `tests/unit/App.signInWait.test.tsx:221`: two reads failing is not enough
    - `tests/unit/App.signInWait.test.tsx:224`: the app opens when the third settles
  - `tests/unit/App.signInWait.test.tsx:244` (component) opens the app after 1.5 s when a read never answers
    - `tests/unit/App.signInWait.test.tsx:252`: still "Signing in..." at 1499 ms
    - `tests/unit/App.signInWait.test.tsx:255`: the app is open at 1500 ms
  - `tests/unit/App.signInWait.test.tsx:337` (component) opens the app at once for a notification on the auth-loading screen (a boot)
    - `tests/unit/App.signInWait.test.tsx:353`: a session that arrives during start-up opens the app with no wait
    - `tests/unit/App.signInWait.test.tsx:354`: the sign-in screen is not shown
  - `tests/unit/stores/firstScreenReady.test.ts:50` (unit) counts a failed read as answered, for each of the three
    - `tests/unit/stores/firstScreenReady.test.ts:51`: a failed read counts as answered for each of the three reads

---

#### AUTH-04 (P0): On the website, "Continue with Google" reads "Redirecting to Google..." and sends the browser to Google, which returns to the app's home address signed in. If the redirect cannot start, the screen shows "Failed to initiate Google sign-in. Please try again."

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The redirect, its return address, the in-progress label and the code exchange are each established. The failure message when the redirect cannot start has no test at any level.
- **Stated behaviours:**
  - ✅ Tapping "Continue with Google" makes the button read "Redirecting to Google..."
  - ✅ The browser is sent to the Google authorize address
  - ✅ Google is told to return to the app's home address
  - ✅ The return is completed into a signed-in session
  - ❌ If the redirect cannot start, the screen shows "Failed to initiate Google sign-in. Please try again."
- **Tests:**
  - `tests/e2e/auth/google-oauth.spec.ts:26` (e2e) [P0] should initiate OAuth redirect when Google button clicked
    - `tests/e2e/auth/google-oauth.spec.ts:69`: one request goes to the authorize address
    - `tests/e2e/auth/google-oauth.spec.ts:71`: it starts a flow tied to this browser
    - `tests/e2e/auth/google-oauth.spec.ts:75`: the return address is the app's home address
  - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:211` (component) disables every other control while the Google redirect is pending
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:220`: the button reads "Redirecting to Google..."
  - `tests/unit/api/supabaseClientAuthFlow.test.ts:534` (unit) redeems a code callback for a flow this browser started
    - `tests/unit/api/supabaseClientAuthFlow.test.ts:592`: the returning page exchanges the code with the stored verifier
    - `tests/unit/api/supabaseClientAuthFlow.test.ts:593`: the exchange leaves a signed-in session
  - `tests/unit/api/supabaseClientAuthFlow.test.ts:400` (unit) sends the authorize redirect_to to the deployed base path
    - `tests/unit/api/supabaseClientAuthFlow.test.ts:441`: the real signInWithGoogle asks to be returned to the home address, not the page it was on
  - `tests/api/pkce-code-exchange.spec.ts:113` (api) [P0] a code is exchanged only by the client that started the flow
    - `tests/api/pkce-code-exchange.spec.ts:237`: the real local sign-in server accepts the exchange from the client that started it
    - `tests/api/pkce-code-exchange.spec.ts:238`: the session belongs to that account
- **Gaps:**
  - Missing: No test makes the Google redirect fail to start and checks for "Failed to initiate Google sign-in. Please try again."
- **Recommendation:** (component) Given the sign-in screen and a Google sign-in call that resolves with an error, when "Continue with Google" is tapped, then "Failed to initiate Google sign-in. Please try again." shows and the button is enabled again.

---

#### AUTH-05 (P1): In the iPhone app, "Continue with Google" opens Apple's sign-in sheet instead of leaving the app; closing the sheet or declining at Google returns to the sign-in screen with no error. An installed app from before this feature shows "Google sign-in needs the latest version of the app."

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Unit and component tests establish what the web code does with the plugin's answers, including the two quiet returns and the update message. The plugin is mocked in all of them, so the sheet itself is unproven.
- **Stated behaviours:**
  - ✅ In the iPhone app the web code hands Google's address to the shell's sign-in plugin instead of redirecting the page, then exchanges the returned code
  - ❌ The shell's plugin really presents Apple's sign-in sheet and returns the callback (ios/App/App/NativeAuth.swift)
  - ✅ Closing the sheet returns to the sign-in screen with no error
  - ✅ Declining at Google returns to the sign-in screen with no error
  - ✅ An installed app from before this feature shows "Google sign-in needs the latest version of the app."
- **Tests:**
  - `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:52` (unit) opens the provider in the sign-in sheet and exchanges the returned code
    - `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:55`: the page redirect is skipped and the return address is the app scheme
    - `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:62`: the plugin is started with Google's address (the plugin itself is a mock)
    - `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:66`: the returned code is exchanged
  - `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:83` (unit) reports a closed sheet as cancelled
    - `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:86`: a closed sheet resolves as cancelled, not as an error
  - `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:90` (unit) reports a refusal at Google as cancelled
    - `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:93`: access_denied from Google resolves as cancelled
  - `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:69` (unit) asks for an app update when the installed shell has no NativeAuth plugin
    - `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:75`: a shell without the plugin gets the "needs the latest version" message
  - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:227` (component) returns to the idle form with no error when the Google sheet is closed
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:234`: the button is back to "Continue with Google"
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:237`: no error box shows
  - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:242` (component) tells an app without the Google sign-in sheet to update
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:252`: the screen shows "Google sign-in needs the latest version of the app."
- **Gaps:**
  - Missing: Nothing runs the shell's own NativeAuth plugin: no test shows Apple's sign-in sheet opening in the iPhone app, or its close and callback reaching the web code; every test replaces the plugin with a mock
- **Recommendation:** (e2e) Given the iOS shell signed out on a simulator (scripts/sim-driver), when "Continue with Google" is tapped, then Apple's sign-in sheet is on screen and the app has not left for Safari, and when the sheet is cancelled the sign-in screen shows with no error.

---

#### AUTH-06 (P0): A return from a sign-in that did not finish shows one of four notices on the sign-in screen (cancelled; the sign-in service reported a problem; not the browser it was started in; link expired or already used), and the notice goes away at the next attempt. Only a sign-in started in this browser is accepted, so a link carrying someone else's sign-in cannot sign in or replace the account on the device.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** All four notices, their clearing at the next attempt, and the refusal of a sign-in this browser did not start are asserted in the browser, at the local sign-in server and in component tests. The API test skips only on a local machine with no mail catcher; in CI it fails instead.
- **Stated behaviours:**
  - ✅ A cancelled sign-in returns to the sign-in screen with the "cancelled" notice
  - ✅ A problem reported by the sign-in service shows its own notice, not the cancelled one
  - ✅ A return in a browser that did not start the sign-in shows the "browser you started in" notice
  - ✅ An expired or already used link shows the "expired or was already used" notice
  - ✅ The notice goes away at the next sign-in attempt (password or Google)
  - ✅ Only the browser that started a sign-in can complete it; any other is refused
  - ✅ A link carrying someone else's sign-in cannot sign in
  - ✅ A link carrying someone else's sign-in cannot replace the account on the device
- **Tests:**
  - `tests/e2e/auth/callback-messages.spec.ts:21` (e2e) [P1] explains a sign-in the provider refused
    - `tests/e2e/auth/callback-messages.spec.ts:26`: the sign-in screen shows
    - `tests/e2e/auth/callback-messages.spec.ts:28`: the notice says cancelled
  - `tests/e2e/auth/callback-messages.spec.ts:32` (e2e) [P1] explains a code callback that belongs to another browser
    - `tests/e2e/auth/callback-messages.spec.ts:40`: the notice names the browser the sign-in started in
  - `tests/unit/components/LoginScreen.callbackNotice.test.tsx:55` (component) explains a sign-in link that has expired or been used already
    - `tests/unit/components/LoginScreen.callbackNotice.test.tsx:60`: the expired-or-used notice shows
  - `tests/unit/components/LoginScreen.callbackNotice.test.tsx:68` (component) separates a provider-side failure from a cancellation
    - `tests/unit/components/LoginScreen.callbackNotice.test.tsx:76`: the notice does not say cancelled
    - `tests/unit/components/LoginScreen.callbackNotice.test.tsx:77`: it says the sign-in service reported a problem
  - `tests/e2e/auth/implicit-fragment-rejection.spec.ts:125` (e2e) [P0] cannot replace the signed-in account
    - `tests/e2e/auth/implicit-fragment-rejection.spec.ts:152`: the stored sign-in still belongs to the original account
    - `tests/e2e/auth/implicit-fragment-rejection.spec.ts:168`: the background record never belongs to the other account
  - `tests/api/pkce-code-exchange.spec.ts:113` (api) [P0] a code is exchanged only by the client that started the flow
    - `tests/api/pkce-code-exchange.spec.ts:200`: a client that did not start the sign-in gets no session
    - `tests/api/pkce-code-exchange.spec.ts:222`: a client with the wrong secret is refused by the server
    - `tests/api/pkce-code-exchange.spec.ts:238`: the client that started it is signed in

---

#### AUTH-07 (P1): An account that has never chosen a name (its name is empty, is its own email, or is "Unknown") gets a blocking "Welcome! What would you like to be called?" step after sign-in, with no way to close it. The name must be 3 to 30 characters, not the account's email and not "Unknown"; "Continue" saves it and opens the app.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A browser test against the local stack shows the step for a nameless account and the save that opens the app; component and unit tests establish the three "no name" cases, each refusal rule and that the step cannot be closed.
- **Stated behaviours:**
  - ✅ An account whose name is its own email gets the name step after sign-in, and again on a reload
  - ✅ An empty name and the name "Unknown" also count as no name chosen
  - ✅ The step blocks the app and reads "Welcome!" and "What would you like to be called?"
  - ✅ The step has no way to close it
  - ✅ A name under 3 or over 30 characters is refused
  - ✅ A name equal to the account's email is refused
  - ✅ The name "Unknown" is refused
  - ✅ "Continue" saves the name and opens the app
- **Tests:**
  - `tests/e2e/auth/display-name-setup.spec.ts:92` (e2e) [P0] should show display name setup for new OAuth users
    - `tests/e2e/auth/display-name-setup.spec.ts:104`: premise: the new account's stored name is its email
    - `tests/e2e/auth/display-name-setup.spec.ts:123`: the name step shows after sign-in
    - `tests/e2e/auth/display-name-setup.spec.ts:124`: the app is not shown behind it
    - `tests/e2e/auth/display-name-setup.spec.ts:137`: it shows again on a reload
  - `tests/e2e/auth/display-name-setup.spec.ts:141` (e2e) [P0] should allow setting display name and proceed to app
    - `tests/e2e/auth/display-name-setup.spec.ts:185`: the step closes after Continue
    - `tests/e2e/auth/display-name-setup.spec.ts:186`: the app opens
    - `tests/e2e/auth/display-name-setup.spec.ts:189`: the chosen name is saved on the server
    - `tests/e2e/auth/display-name-setup.spec.ts:201`: the step stays closed after a reload
  - `tests/unit/api/ownDisplayNameContract.test.ts:89` (unit) treats %s as unset
    - `tests/unit/api/ownDisplayNameContract.test.ts:99`: null, empty, spaces, "Unknown" and the own email (any case) all read as no name chosen
  - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:269` (component) rejects a too-short name before touching the network
    - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:273`: a name of 2 characters once trimmed shows the 3 to 30 characters message
  - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:220` (component) refuses %s without writing
    - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:228`: the own email, in any case, is refused with a message
    - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:232`: nothing is written
  - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:320` (component) cannot be dismissed with Escape
    - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:328`: the step is still open after Escape

---

#### AUTH-08 (P2): The name step refuses offline with "You are offline. Name changes need a connection to save.", and shows "Could not find your profile to save the name to" when the save changed nothing; in both cases it stays open. If the check for whether a name exists fails, the step is not shown, so a failed read never forces a named account into it.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests assert both messages with the step left open, and an App-level component test asserts the step stays away when the name read fails. No browser test covers these three states, but each is a screen state a component test reaches.
- **Stated behaviours:**
  - ✅ Offline, the step refuses with "You are offline. Name changes need a connection to save." before any request, and stays open
  - ✅ When the save changed nothing it shows "Could not find your profile to save the name to" and stays open
  - ✅ If the check for whether a name exists fails, the step is not shown and the app opens
- **Tests:**
  - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:187` (component) offline: refuses before reading the session or writing, with the offline reason inline
    - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:192`: the offline message shows
    - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:196`: nothing is written
    - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:198`: the step stays open
  - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:172` (component) shows the failure inline and stays open when the write matches no row
    - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:179`: the "Could not find your profile" message shows
    - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:183`: the step does not complete
    - `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:184`: the step stays open
  - `tests/unit/App.eventsSession.test.tsx:804` (component) leaves the gate alone when the profile read fails
    - `tests/unit/App.eventsSession.test.tsx:812`: the name step is not shown when the name read fails
    - `tests/unit/App.eventsSession.test.tsx:813`: the app is shown
  - `tests/unit/api/ownDisplayNameContract.test.ts:148` (unit) reports a transport failure as error, not as unset
    - `tests/unit/api/ownDisplayNameContract.test.ts:150`: a failed read answers "error", never "no name chosen"

---

#### AUTH-09 (P2): After sign-in (and the name step), a "Welcome to Your App" screen with falling hearts shows on a device's first open, and again whenever 60 minutes have passed since "Continue" was last pressed on it. Settings > "Replay welcome message" shows it again without restarting the 60 minutes, and tapping a push notification skips it.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** First open, the return after a stale saved time, the Settings replay and the push-tap skip are all asserted. What starts the 60 minutes, the Continue press saving the time, is never checked.
- **Stated behaviours:**
  - ✅ A "Welcome to Your App" screen with falling hearts shows on the first open after sign-in
  - ✅ It shows again when the last "Continue" is more than 60 minutes old
  - ❌ Pressing "Continue" on it records the time, so it does not show again inside 60 minutes
  - ✅ Settings > "Replay welcome message" shows it again
  - ✅ A replay does not restart the 60 minutes
  - ✅ Tapping a push notification skips it and opens the app
- **Tests:**
  - `tests/e2e/home/welcome-splash.spec.ts:10` (e2e) [P0] should show welcome splash on first visit
    - `tests/e2e/home/welcome-splash.spec.ts:21`: with no saved time the welcome screen shows
    - `tests/e2e/home/welcome-splash.spec.ts:22`: it has a welcome heading
  - `tests/e2e/home/welcome-splash.spec.ts:25` (e2e) [P0] should dismiss splash and show main app
    - `tests/e2e/home/welcome-splash.spec.ts:38`: Continue closes it
    - `tests/e2e/home/welcome-splash.spec.ts:39`: the app shows
  - `src/components/shared/__tests__/kitSurfaces.test.tsx:336` (component) renders a page ground, lucide heart rain, a kit card and a primary Continue
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:344`: the heading found by its name "Welcome to Your App" (query at line 341) is in the card
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:354`: 15 falling hearts are drawn
  - `tests/unit/App.pushRegistration.test.tsx:273` (component) dismisses the welcome splash a cold start would show, without stamping it as seen
    - `tests/unit/App.pushRegistration.test.tsx:278`: a saved time 61 minutes old brings the welcome screen back
    - `tests/unit/App.pushRegistration.test.tsx:284`: a push tap removes it
    - `tests/unit/App.pushRegistration.test.tsx:285`: the app shows
    - `tests/unit/App.pushRegistration.test.tsx:287`: the saved time is unchanged
  - `tests/e2e/settings/settings-kit.spec.ts:108` (e2e) [P1] should replay the welcome message from About and return to Settings
    - `tests/e2e/settings/settings-kit.spec.ts:116`: the replay row shows the welcome screen
    - `tests/e2e/settings/settings-kit.spec.ts:124`: the saved time is the same after the replay
- **Gaps:**
  - Missing: No test presses "Continue" and then checks that the time was saved or that a reopen inside 60 minutes skips the welcome screen; the 60-minute edge itself (59 against 60 minutes) is not tested either
- **Considered and rejected:**
  - `tests/e2e/home/welcome-splash.spec.ts:9` Welcome Splash: The file header says the splash must "respect timer", but neither test in the describe reads or moves the 60-minute time: both only remove the saved time and check the screen shows and closes.
- **Recommendation:** (e2e) Given a signed-in first open with no saved time and a page clock, when "Continue" is pressed and the page is reloaded 59 minutes later, then no welcome screen shows; and when it is reloaded 60 minutes after the press, then the welcome screen shows.

---

#### AUTH-10 (P1): Reopening the app while signed in opens it without the sign-in screen: at once when the device is offline, and after at most 1.5 seconds when the server is slow or unreachable.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Browser tests reload signed in normally, offline and with the sign-in renewal held, and land in the app each time; unit tests pin the no-wait offline answer and the 1.5 second cap.
- **Stated behaviours:**
  - ✅ Reopening the app while signed in opens it without the sign-in screen
  - ✅ Offline, the reopen is signed in and waits on nothing
  - ✅ With a slow or unreachable server, the reopen is signed in after at most 1.5 seconds
- **Tests:**
  - `tests/e2e/auth/login.spec.ts:168` (e2e) [P0] should persist session across page reloads
    - `tests/e2e/auth/login.spec.ts:191`: after a reload the app is shown
    - `tests/e2e/auth/login.spec.ts:192`: the sign-in screen is not
  - `tests/e2e/settings/profile-email-first-frame.spec.ts:133` (e2e) [P0] ${way}
    - `tests/e2e/settings/profile-email-first-frame.spec.ts:173`: for the ways "reload, offline" and "reload, online, slow session read" (sign-in renewal held), the signed-in Profile page shows after the reload
    - `tests/e2e/settings/profile-email-first-frame.spec.ts:174`: it shows the account's email
  - `src/api/auth/__tests__/sessionService.test.ts:276` (unit) offline: answers with the stored session at once
    - `src/api/auth/__tests__/sessionService.test.ts:281`: offline, the stored sign-in is answered while the SDK has not answered at all
  - `src/api/auth/__tests__/sessionService.test.ts:294` (unit) online but slow: answers with the stored session after the wait
    - `src/api/auth/__tests__/sessionService.test.ts:304`: no answer 1 ms before the 1.5 s wait ends
    - `src/api/auth/__tests__/sessionService.test.ts:307`: the stored sign-in is answered at 1.5 s

---

#### AUTH-11 (P0): An unreachable server never signs anyone out; only the stored sign-in being removed (a real log out, or the server refusing it) shows the sign-in screen. While the server cannot renew the sign-in, requests fail like a dropped connection, so screens keep their saved data instead of emptying; a device clock ahead of the server's does not end the sign-in either.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The no-sign-out rule, both real ways to the sign-in screen, the request refusal and the clock rule are each established. The stated result on screens, saved data kept, is only implied by the unit-level refusal and never shown on a screen.
- **Stated behaviours:**
  - ✅ An unreachable server does not sign anyone out: same screen, same account
  - ✅ A real log out shows the sign-in screen
  - ✅ The server refusing the stored sign-in shows the sign-in screen
  - ✅ While the sign-in cannot be renewed, data requests fail like a dropped connection and are never sent without the person's sign-in
  - ❌ In that state, screens keep showing their saved data instead of emptying
  - ✅ A device clock ahead of the server's does not end the sign-in
- **Tests:**
  - `tests/e2e/auth/logout.spec.ts:227` (e2e) [P1] an unreachable server signs nobody out and leaves the screen alone
    - `tests/e2e/auth/logout.spec.ts:245`: the renewal really failed as an unreachable server
    - `tests/e2e/auth/logout.spec.ts:247`: no sign-in screen
    - `tests/e2e/auth/logout.spec.ts:248`: still on the same page
    - `tests/e2e/auth/logout.spec.ts:251`: still the same account
  - `tests/e2e/auth/logout.spec.ts:179` (e2e) [P0] the server ending the session elsewhere, then sign in: Home opens at /
    - `tests/e2e/auth/logout.spec.ts:191`: when the server refuses the stored sign-in the sign-in screen shows
  - `tests/e2e/auth/logout.spec.ts:111` (e2e) [P0] Log out from Settings, then sign in: Home opens at /
    - `tests/e2e/auth/logout.spec.ts:130`: a real log out shows the sign-in screen
  - `src/api/__tests__/authStorage.test.ts:71` (unit) refuses a data request with $label
    - `src/api/__tests__/authStorage.test.ts:86`: with a sign-in stored and no user token, a data request is refused as "Failed to fetch" and never sent (helper assertions at lines 52 to 54)
  - `tests/unit/api/supabaseClientAuthFlow.test.ts:665` (unit) lets the token refresh through and sends no data request as anon
    - `tests/unit/api/supabaseClientAuthFlow.test.ts:673`: the data read fails
    - `tests/unit/api/supabaseClientAuthFlow.test.ts:678`: no data request left the device
    - `tests/unit/api/supabaseClientAuthFlow.test.ts:679`: the stored sign-in is still there
  - `src/api/__tests__/authStorage.test.ts:403` (unit) keeps the session: no refresh, no SIGNED_OUT, expiry on the device clock
    - `src/api/__tests__/authStorage.test.ts:417`: with the device clock 5 days ahead no renewal is attempted
    - `src/api/__tests__/authStorage.test.ts:418`: no sign-out happens
    - `src/api/__tests__/authStorage.test.ts:423`: the stored sign-in is kept
- **Gaps:**
  - Missing: No test seeds saved data on a screen, puts the stored sign-in into the cannot-be-renewed state and checks the saved data is still shown. tests/e2e/auth/logout.spec.ts:245-251 proves nobody is signed out and the screen stays, but not that saved data stays.
- **Recommendation:** (e2e) Given a signed-in device that has a saved copy (for example the Love Notes thread), an expired stored token and a renewal request that is aborted, when the app is reloaded and that screen opens, then the saved data is shown, no sign-in screen appears and no data request is sent without the user's token.

---

#### AUTH-12 (P0): When the server ends the sign-in (for example after "Log out of all devices" on another device), the sign-in screen shows, the account's saved data is deleted from the device, and the next sign-in opens on Home. A signed-out visit to a deep address such as the Profile page keeps that page through sign-in.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Browser tests end the sign-in from the server side and assert the sign-in screen, Home on the next sign-in and the kept deep address; the data deletion on that same signed-out transition is asserted against a real device database in unit tests and in the browser for a Settings log out.
- **Stated behaviours:**
  - ✅ When the server ends the sign-in, the sign-in screen shows
  - ✅ The account's saved data is deleted from the device when the sign-in ends
  - ✅ The next sign-in opens on Home, not the page or admin panel that was open
  - ✅ A signed-out visit to /settings/profile keeps that page through sign-in
- **Tests:**
  - `tests/e2e/auth/logout.spec.ts:179` (e2e) [P0] the server ending the session elsewhere, then sign in: Home opens at /
    - `tests/e2e/auth/logout.spec.ts:190`: the app store is signed out after the server refuses the renewal
    - `tests/e2e/auth/logout.spec.ts:191`: the sign-in screen shows
    - `tests/e2e/auth/logout.spec.ts:192`: the address is back to /
    - `tests/e2e/auth/logout.spec.ts:196`: after signing in again Home is what shows (helper assertions at lines 77 and 80)
  - `tests/e2e/auth/logout.spec.ts:204` (e2e) [P1] the session ending on the admin panel, then sign in: Home opens at /, not the panel
    - `tests/e2e/auth/logout.spec.ts:221`: Home opens after signing in again
    - `tests/e2e/auth/logout.spec.ts:222`: the admin panel is not open
  - `tests/e2e/auth/logout.spec.ts:258` (e2e) [P1] /settings/profile keeps its page through sign-in
    - `tests/e2e/auth/logout.spec.ts:266`: the Profile page shows after sign-in
    - `tests/e2e/auth/logout.spec.ts:267`: the address is still /settings/profile
  - `tests/unit/stores/signOutClearsAccountState.test.ts:931` (unit) deletes the outgoing account's local copies (custom messages and favorites included), cached images and synced moods, and nothing else
    - `tests/unit/stores/signOutClearsAccountState.test.ts:938`: the signed-out transition deletes the account's saved copies, cached pictures and synced moods from the device database (helper assertions at lines 879 to 888)
  - `tests/unit/stores/signOutClearsAccountState.test.ts:1034` (unit) deletes the recorded owner's saved data on a no-session boot
    - `tests/unit/stores/signOutClearsAccountState.test.ts:1050`: a start-up that finds the sign-in gone deletes the last account's saved data
  - `tests/e2e/auth/logout.spec.ts:436` (e2e) [P1] deletes the outgoing account's saved anniversaries, custom messages and favorites from the device
    - `tests/e2e/auth/logout.spec.ts:494`: in the browser, the same signed-out transition leaves none of the account's saved copies

---

#### AUTH-13 (P0): Settings > "Log out" signs out this device only and leads to the sign-in screen. It works with no connection or an unreachable server (the device is still signed out); any other failure shows "Failed to log out. Please try again." and the person stays signed in.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The normal log out is asserted in the browser, the failure message in a component test, and the offline and unreachable-server paths in unit tests against the sign-in library. The offline state the requirement names is never asserted on a screen.
- **Stated behaviours:**
  - ✅ Settings > "Log out" leads to the sign-in screen
  - ✅ It signs out this device only
  - ✅ With no connection or an unreachable server the stored sign-in is still removed and the sign-out is announced to the app
  - ❌ Tapping "Log out" offline or with the server unreachable ends on the sign-in screen (shown on a screen)
  - ✅ Any other failure shows "Failed to log out. Please try again."
  - ✅ After that failure the person stays signed in
- **Tests:**
  - `tests/e2e/auth/logout.spec.ts:274` (e2e) [P0] should sign out and show login screen
    - `tests/e2e/auth/logout.spec.ts:291`: the row reads "Log out"
    - `tests/e2e/auth/logout.spec.ts:297`: the sign-in screen shows after the tap
  - `src/api/auth/__tests__/authServices.test.ts:192` (unit) clears SW auth token on successful sign-out
    - `src/api/auth/__tests__/authServices.test.ts:198`: the sign-out is asked for this device only, never every device
  - `src/api/auth/__tests__/authServices.test.ts:304` (unit) removes the stored session, then signs out on this device without throwing
    - `src/api/auth/__tests__/authServices.test.ts:311`: with the server unreachable the sign-out still succeeds
    - `src/api/auth/__tests__/authServices.test.ts:315`: the stored sign-in is gone
  - `tests/unit/api/supabaseClientAuthFlow.test.ts:682` (unit) signs out on this device: SIGNED_OUT with no session, and the store is empty
    - `tests/unit/api/supabaseClientAuthFlow.test.ts:693`: with every request failing, the real sign-in library still announces signed out
    - `tests/unit/api/supabaseClientAuthFlow.test.ts:694`: the stored sign-in is gone
  - `src/components/Settings/__tests__/Settings.kit.test.tsx:154` (component) shows a kit alert and re-enables the row when the log-out fails
    - `src/components/Settings/__tests__/Settings.kit.test.tsx:163`: "Failed to log out. Please try again." shows
    - `src/components/Settings/__tests__/Settings.kit.test.tsx:165`: the row is usable again, still in Settings
  - `src/api/auth/__tests__/authServices.test.ts:380` (unit) a non-retryable error still throws, keeps the stored session and makes no local call
    - `src/api/auth/__tests__/authServices.test.ts:384`: a server error is thrown to Settings
    - `src/api/auth/__tests__/authServices.test.ts:386`: the stored sign-in is kept
- **Gaps:**
  - Missing: No browser or component test taps "Log out" offline or with the log-out request failing to reach the server and checks the sign-in screen shows; that path is only proven below the screen
- **Recommendation:** (e2e) Given a signed-in person on Settings with the device offline (and, separately, with the log-out request aborted), when "Log out" is tapped, then the sign-in screen shows, no "Failed to log out" message appears and a reload still shows the sign-in screen.

---

#### AUTH-14 (P1): "Log out of all devices" first asks "Log out on every device? You'll need to sign in again on each one."; offline it is refused before the question with "You are offline. Logging out of all devices needs a connection to go through." If the other devices could not be reached, this device is still signed out and the sign-in screen says "You're logged out on this device, but your other devices could not be logged out..."

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A browser test asserts the question, the offline refusal and that nothing is sent; the partial result is established in three joined steps: the service reports it, Settings hands over the exact notice, and the sign-in screen displays a handed notice.
- **Stated behaviours:**
  - ✅ "Log out of all devices" first asks "Log out on every device? You'll need to sign in again on each one." and logs out nothing until confirmed
  - ✅ Offline it is refused before the question with "You are offline. Logging out of all devices needs a connection to go through." and no request is sent
  - ✅ Confirming logs out and leads to the sign-in screen
  - ✅ If the other devices could not be reached, this device is still signed out
  - ✅ In that case the sign-in screen says "You're logged out on this device, but your other devices could not be logged out..."
- **Tests:**
  - `tests/e2e/auth/logout-everywhere.spec.ts:24` (e2e) [P1] refuses offline with no dialog, and otherwise asks before logging out
    - `tests/e2e/auth/logout-everywhere.spec.ts:56`: offline, the exact offline message shows
    - `tests/e2e/auth/logout-everywhere.spec.ts:59`: no question is asked
    - `tests/e2e/auth/logout-everywhere.spec.ts:62`: no request went out
    - `tests/e2e/auth/logout-everywhere.spec.ts:72`: online, the question has the exact words
    - `tests/e2e/auth/logout-everywhere.spec.ts:83`: cancelling sends no log-out
  - `tests/e2e/auth/logout.spec.ts:139` (e2e) [P0] Log out of all devices from Settings, then sign in: Home opens at /
    - `tests/e2e/auth/logout.spec.ts:168`: after confirming, the sign-in screen shows
  - `src/api/auth/__tests__/authServices.test.ts:339` (unit) everywhere, on a stored session: signs out here, then reports the other devices were not
    - `src/api/auth/__tests__/authServices.test.ts:345`: with the server unreachable the result says the other devices were not logged out
    - `src/api/auth/__tests__/authServices.test.ts:350`: this device's stored sign-in is gone
  - `src/components/Settings/__tests__/Settings.kit.test.tsx:280` (component) hands a partial log-out to the login screen as a notice
    - `src/components/Settings/__tests__/Settings.kit.test.tsx:288`: Settings hands the exact "You're logged out on this device, but your other devices could not be logged out..." text to the sign-in screen
  - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:287` (component) shows a notice already set when the screen mounts
    - `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:292`: the sign-in screen shows the notice text it was handed
  - `src/components/Settings/__tests__/Settings.kit.test.tsx:303` (component) refuses to log out of all devices offline, before any dialog or request
    - `src/components/Settings/__tests__/Settings.kit.test.tsx:311`: the offline message shows
    - `src/components/Settings/__tests__/Settings.kit.test.tsx:314`: no question is asked
    - `src/components/Settings/__tests__/Settings.kit.test.tsx:315`: no log-out call is made

---

#### AUTH-15 (P0): Signing out deletes the account's data from the device: every saved offline copy and every cached picture; everything held on screen is cleared too. The server keeps everything, so it comes back at the next sign-in. In the iPhone app it also cancels the phone's scheduled date-reminder alerts (the dates themselves stay), removes delivered notifications and the icon badge, and stops pushes to the device.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The web half is established in the browser and against a real device database: copies and pictures deleted, the screen state cleared, data back from the server. The iPhone half is proven only as calls into mocked native plugins.
- **Stated behaviours:**
  - ✅ Signing out deletes the account's saved offline copies from the device
  - ✅ Signing out deletes the account's cached pictures
  - ✅ Everything held on screen (notes, photos, moods, events, partner) is cleared
  - ✅ The server keeps everything, so it comes back at the next sign-in
  - ✅ In the iPhone app the web code asks the shell to cancel every scheduled date-reminder alert on sign-out
  - ✅ It asks the shell to remove delivered notifications, clear the icon badge and stop pushes, and removes the device from the server's push list
  - ❌ On a real or simulated iPhone these take effect: no alert left scheduled, no delivered notification or badge, no push arriving
- **Tests:**
  - `tests/e2e/auth/logout.spec.ts:436` (e2e) [P1] deletes the outgoing account's saved anniversaries, custom messages and favorites from the device
    - `tests/e2e/auth/logout.spec.ts:494`: none of the account's saved copies are left in the device database
    - `tests/e2e/auth/logout.spec.ts:498`: nor in local storage
  - `tests/e2e/auth/logout.spec.ts:325` (e2e) [P0] signing out empties the account's notes, photos, moods, events and partner from the store
    - `tests/e2e/auth/logout.spec.ts:423`: the seeded note and event, and the photos, moods and partner, are gone from what the app holds
  - `tests/unit/stores/signOutClearsAccountState.test.ts:931` (unit) deletes the outgoing account's local copies (custom messages and favorites included), cached images and synced moods, and nothing else
    - `tests/unit/stores/signOutClearsAccountState.test.ts:938`: the account's copies and cached picture are deleted while another account's stay (helper assertions at lines 879 to 912)
  - `tests/e2e/account-data/account-data.spec.ts:241` (e2e) [P1] a same-account re-login refreshes the favorite under a new session version
    - `tests/e2e/account-data/account-data.spec.ts:256`: after sign-out and sign-in the favorite is back from the server
    - `tests/e2e/account-data/account-data.spec.ts:264`: and again after a second sign-out and sign-in
  - `src/services/__tests__/pushNotifications.remove.test.ts:248` (unit) unregisters from APNs, empties Notification Center, clears the badge and forgets the token
    - `src/services/__tests__/pushNotifications.remove.test.ts:253`: the push plugin is asked to unregister (the plugin is a mock)
    - `src/services/__tests__/pushNotifications.remove.test.ts:255`: delivered notifications are asked to be removed
    - `src/services/__tests__/pushNotifications.remove.test.ts:256`: the badge is asked to be cleared
    - `src/services/__tests__/pushNotifications.remove.test.ts:257`: the saved push token is forgotten
  - `tests/unit/stores/signOutCancelsDateReminders.test.ts:58` (unit) sign-out (clearAuth) cancels once
    - `tests/unit/stores/signOutCancelsDateReminders.test.ts:64`: sign-out calls the date-reminder cancel once
- **Gaps:**
  - Missing: Nothing runs the iPhone shell: no simulator check shows that after a log out no date-reminder alert is still scheduled, Notification Center and the badge are empty, and pushes stop; the unit tests replace every native plugin with a mock
- **Considered and rejected:**
  - `tests/e2e/auth/logout.spec.ts:301` [P0] should clear session data on logout: The title reads like data deletion, but its one assertion (line 322) is that a reload shows the sign-in screen: it proves the stored sign-in is gone, not that any account data was deleted.
- **Recommendation:** (e2e) Given the iOS shell on a simulator, signed in with a date that has a pending reminder (sim pending lists it) and a delivered notification with a badge, when sim signout runs, then sim pending lists no reminder, Notification Center and the badge are empty, and the dates are still listed after signing in again.

---

#### AUTH-16 (P0): Signing out keeps what has not been sent yet (unsent notes and picks), so the owner can send it at their next sign-in. Device settings are kept, except this device's copy of the couple's anniversaries, which is cleared (the server keeps them).

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Picks kept and re-sent, the anniversaries copy cleared and one device setting kept are all asserted. The love-note queue is only tested with a simulated account change, not the real sign-out, and the settings blob as a whole is not checked.
- **Stated behaviours:**
  - ✅ Unsent Daily picks stay on the device when the account signs out
  - ✅ The picks that sign-out kept are sent when the same account signs in again
  - ✅ Unsent love notes belong to their account: they are sent when their owner is signed in again and never by another account
  - ❌ The real sign-out (clearAuth and the device clean-up it starts) leaves the unsent love notes in place
  - ✅ A device setting (the choice to download photos over mobile data) is kept through sign-out
  - ❌ The rest of the saved device settings (for example the theme) are unchanged after sign-out
  - ✅ This device's copy of the couple's anniversaries is cleared at sign-out, from the store, IndexedDB and localStorage
- **Tests:**
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:832` (unit) keeps the rows on disk and clears the view's copy
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:840`: the on-screen list of queued picks is emptied by clearAuth
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:841`: the queued pick is still stored on the device after clearAuth
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:291` (unit) sends the row the sign-out kept
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:296`: the pick is still queued while signed out
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:302`: the pick is sent once the same account signs in again
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:303`: the queue is empty after the send
  - `tests/unit/stores/notesSlice.queueStaleSession.test.ts:132` (unit) account switch: A's queued rows send when A signs back in
    - `tests/unit/stores/notesSlice.queueStaleSession.test.ts:138`: A's three queued notes reach the server once A is the signed-in account again
    - `tests/unit/stores/notesSlice.queueStaleSession.test.ts:143`: A's queue is empty afterwards
  - `tests/unit/stores/signOutClearsAccountState.test.ts:1053` (unit) keeps the device's photo download choice across sign-out
    - `tests/unit/stores/signOutClearsAccountState.test.ts:1063`: the mobile-data photo choice is still stored after sign-out
  - `tests/unit/stores/signOutClearsAccountState.test.ts:623` (unit) drops the previous couple's anniversaries, shared dates and own profile
    - `tests/unit/stores/signOutClearsAccountState.test.ts:655`: the anniversaries inside the device settings are emptied by sign-out
  - `tests/e2e/auth/logout.spec.ts:436` (e2e) [P1] deletes the outgoing account's saved anniversaries, custom messages and favorites from the device
    - `tests/e2e/auth/logout.spec.ts:494`: none of the account's saved copies (anniversaries included) remain in IndexedDB after Log out
    - `tests/e2e/auth/logout.spec.ts:498`: the anniversary label is not in localStorage either
- **Gaps:**
  - Missing: No test runs the real sign-out with unsent love notes waiting and checks they are still on the device: the love-note test changes the signed-in account by setting the store directly on a notes-only store, so the sign-out clean-up never runs against the note queue.
  - Missing: No test checks that the other saved device settings (such as the theme) are unchanged after sign-out; only the mobile-data photo choice is checked.
- **Recommendation:** (unit) Given account A signed in on the real store with one love note in the note queue and a non-default theme, when clearAuth() runs and its device deletes have finished, then the note is still in A's queue and the theme is unchanged; and when A signs in again and the queue is drained, then the note is sent.

---

#### AUTH-17 (P0): When a different account signs in on the same device (after a log out, over a live sign-in, or after the first account's sign-in ended unseen), the first account's saved data is deleted and its custom daily messages and favourites leave Home. A server answer for the earlier account that arrives after the change is thrown away.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Each of the three ways a different account can arrive is asserted against a real IndexedDB, the Home state is asserted in the store and (for favourites) in the browser, and late answers are shown to be dropped. The custom-message card itself is checked in the store, not in a browser. Lowered from FULL by the independent check: No component or browser test renders Home after the account change and checks the first account's custom message is not shown; it is checked only as store state (tests/unit/stores/signOutClearsAccountState.test.ts:505-517).
- **Stated behaviours:**
  - ✅ After a log out, a different account signing in finds none of the first account's saved data on the device
  - ✅ Signing in over a live sign-in deletes the first account's saved data (copies, cached images, synced moods) and nothing of anyone else's
  - ✅ When the first account's sign-in ended unseen, the next account's sign-in deletes the first account's leftover data
  - ❌ The first account's custom daily messages leave Home (the list, the rotation pool and the message on screen)
  - ✅ The first account's favourites leave Home
  - ✅ A server answer for the earlier account that arrives after the change is thrown away (not shown, not saved)
- **Tests:**
  - `tests/e2e/account-data/account-data.spec.ts:182` (e2e) [P1] favorites stay separate across A/B/A: B sees none of A's, and B's changes leave A's alone
    - `tests/e2e/account-data/account-data.spec.ts:210`: B's Home shows the daily message as not a favourite
    - `tests/e2e/account-data/account-data.spec.ts:211`: B's store holds no favourite ids
    - `tests/e2e/account-data/account-data.spec.ts:219`: A's saved favourites copy is gone from the device once B is signed in
  - `tests/unit/stores/signOutClearsAccountState.test.ts:1015` (unit) deletes the outgoing account's saved data on a direct account switch
    - `tests/unit/stores/signOutClearsAccountState.test.ts:1020`: runs the shared check after setAuthUser to another account
    - `tests/unit/stores/signOutClearsAccountState.test.ts:879`: the outgoing account's saved copies read back as gone
    - `tests/unit/stores/signOutClearsAccountState.test.ts:886`: its custom messages and favourites copy is gone
    - `tests/unit/stores/signOutClearsAccountState.test.ts:912`: its unsynced mood (a queued write) survives
  - `tests/unit/stores/signOutClearsAccountState.test.ts:1083` (unit) deletes a previous owner's leftover data when a different account signs in fresh
    - `tests/unit/stores/signOutClearsAccountState.test.ts:1099`: the delete is requested for the recorded previous owner only
    - `tests/unit/stores/signOutClearsAccountState.test.ts:1102`: the previous owner's saved data is gone and other accounts' data is untouched
  - `tests/unit/stores/signOutClearsAccountState.test.ts:496` (unit) %s strips custom messages from the rotation pool but keeps the shared daily ones
    - `tests/unit/stores/signOutClearsAccountState.test.ts:505`: the custom-message list is emptied on sign-out and on a direct switch
    - `tests/unit/stores/signOutClearsAccountState.test.ts:512`: only the shared daily message stays in the pool
    - `tests/unit/stores/signOutClearsAccountState.test.ts:517`: a custom message shown on Home is removed
  - `tests/unit/stores/loaderIdentityGuards.partner.test.ts:240` (unit) discards the partner when the account changed
    - `tests/unit/stores/loaderIdentityGuards.partner.test.ts:251`: the new account's partner is not replaced by the earlier account's late answer
    - `tests/unit/stores/loaderIdentityGuards.partner.test.ts:252`: the earlier account's partner name is nowhere in the store
    - `tests/unit/stores/loaderIdentityGuards.partner.test.ts:254`: the late answer is not saved to the device
  - `tests/unit/stores/loaderIdentityGuards.messages.test.ts:239` (unit) discards the rotation pool when the account changed mid-flight
    - `tests/unit/stores/loaderIdentityGuards.messages.test.ts:250`: the new account's message pool is not replaced
    - `tests/unit/stores/loaderIdentityGuards.messages.test.ts:252`: the earlier account's custom message is nowhere in the store
- **Gaps:**
  - Missing: No component or browser test renders Home after the account change and checks the first account's custom message is not shown; it is checked only as store state (tests/unit/stores/signOutClearsAccountState.test.ts:505-517).

---

#### AUTH-18 (P2): Settings > Profile shows an avatar letter (from the name, else the email), the name, the email, and "Name" and "Birthday" rows that read "Not set" when empty. The saved values show offline and after a failed refresh; the two rows cannot be opened until the profile has answered once, and a failed read with nothing saved opens them empty.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests on the real store assert the header, the "Not set" rows, the offline copy, the locked rows and the empty pages after a failed read; a store test asserts the saved profile survives a failed refresh. No browser test covers these states.
- **Stated behaviours:**
  - ✅ The Profile header shows the name, the email and an avatar letter taken from the name
  - ✅ With no name, the avatar letter comes from the email
  - ✅ The Name and Birthday rows read "Not set" when empty
  - ✅ The saved values show offline, with no server read
  - ✅ The saved values stay after a failed refresh
  - ✅ The two rows cannot be opened until the profile has answered once
  - ✅ A failed read with nothing saved opens both pages with an empty field
- **Tests:**
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:339` (component) shows the name, the email and the name's initial
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:346`: the name is in the header
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:347`: the email is shown
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:348`: the avatar shows the name's first letter
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:352` (component) takes the initial from the email when no display name is set
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:360`: the avatar shows the email's first letter
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:361`: no name line is drawn
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:326` (component) reads Not set for a name and a birthday that are not set
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:333`: the Name row reads Not set
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:334`: the Birthday row reads Not set
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:307` (component) shows the saved copy offline and prefills the Name page from it
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:319`: no server read is made offline
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:321`: the Name row shows the saved name
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:262` (component) disables Name and Birthday, with no value, until the first answer arrives
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:274`: Name is disabled before any answer
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:275`: Birthday is disabled before any answer
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:281`: Name is enabled once the answer lands
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:286` (component) opens both pages with an empty field after a failed read with nothing saved
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:295`: Name can be opened after the failed read
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:301`: the Name field is empty
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:304`: the Birthday field is empty
  - `tests/unit/stores/birthdaysWedding.test.ts:151` (unit) a failed server read keeps what is shown and the copy
    - `tests/unit/stores/birthdaysWedding.test.ts:157`: the saved profile is still what the store shows after the failed read
    - `tests/unit/stores/birthdaysWedding.test.ts:158`: the saved copy is untouched

---

#### AUTH-19 (P1): Name and Birthday are each edited on their own page, prefilled, with "Save" enabled only once the value has changed and is valid: a name of 3 to 30 characters (the account's email and "Unknown" are refused with a message when Save is pressed), a birthday from 1 Jan 1900 to yesterday. A save returns to the page above and the new value shows everywhere without a reload; the birthday page is also reached from Settings > Dates > Your birthday.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Browser tests cover the name and birthday saves end to end, and component tests on the real page cover every limit the requirement names and the second way into the birthday page. The checklist line was corrected on 2026-12-03 after the second check: the code enables Save by length (src/components/Settings/ProfilePage.tsx:129) and refuses the email and "Unknown" when Save is pressed, which is what the tests establish.
- **Stated behaviours:**
  - ✅ Name is edited on its own page, prefilled, with Save off until the value changes
  - ✅ Birthday is edited on its own page, prefilled, with Save off until the value changes
  - ✅ Save stays off for a name shorter than 3 or longer than 30 characters, blank, or unchanged
  - ✅ A name equal to the account email (any case) or "Unknown" is refused and nothing is written
  - ✅ A birthday of today or later cannot be saved; yesterday can
  - ✅ A birthday before 1 Jan 1900 cannot be saved
  - ✅ Saving a name returns to the page above and the new name shows on the row, the header and the top page with no reload
  - ✅ Saving a birthday returns to Profile and the row shows it with no reload
  - ✅ The birthday page is also reached from Settings > Dates > Your birthday
- **Tests:**
  - `tests/e2e/auth/display-name-setup.spec.ts:291` (e2e) [P1] should change the display name in Settings and show it in the chat
    - `tests/e2e/auth/display-name-setup.spec.ts:344`: the Name field opens holding the current name
    - `tests/e2e/auth/display-name-setup.spec.ts:345`: Save is disabled before a change
    - `tests/e2e/auth/display-name-setup.spec.ts:356`: the Name page closes after Save
    - `tests/e2e/auth/display-name-setup.spec.ts:358`: the Name row shows the new name
    - `tests/e2e/auth/display-name-setup.spec.ts:359`: the header shows the new name
    - `tests/e2e/auth/display-name-setup.spec.ts:362`: the top page's Profile row shows the new name
    - `tests/e2e/auth/display-name-setup.spec.ts:367`: the server row holds the new name
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:543` (component) stays off for a name that is too short, too long, blank or unchanged
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:549`: two characters keeps Save off
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:552`: 31 characters keeps Save off
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:554`: a blank name keeps Save off
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:556`: the unchanged name keeps Save off
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:559`: nothing is written
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:563` (component) refuses %s in the Error box, keeps the value and writes nothing
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:575`: the email (either case) and "Unknown" are refused with a reason
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:579`: nothing is written
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:746` (component) keeps Save off for today and for a later day, and sends nothing
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:752`: today keeps Save off
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:755`: tomorrow keeps Save off
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:758`: nothing is written
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:762` (component) accepts yesterday, the latest date the field offers
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:767`: the latest date offered is yesterday
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:769`: Save turns on for yesterday
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:772`: yesterday is written
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:776` (component) keeps Save off for a birthday before 1900 (a mistyped year)
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:781`: the earliest date offered is 1 Jan 1900
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:784`: a year before 1900 keeps Save off
  - `tests/e2e/settings/birthdays-wedding.spec.ts:172` (e2e) [P1] a birthday the partner saves in Settings shows on this Home after reload
    - `tests/e2e/settings/birthdays-wedding.spec.ts:232`: the server accepts the birthday save
    - `tests/e2e/settings/birthdays-wedding.spec.ts:240`: the Birthday page closes after Save
    - `tests/e2e/settings/birthdays-wedding.spec.ts:242`: the Birthday row shows the saved year
    - `tests/e2e/settings/birthdays-wedding.spec.ts:255`: the partner's device reads the saved birthday
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:759` (component) opens the birthday page titled Date, a past-only date field prefilled
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:767`: the page opens at /settings/dates/birthday/date from Your birthday
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:770`: the field is prefilled with the saved birthday
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:772`: Save is off before a change

---

#### AUTH-20 (P2): Offline, "Save" is refused with "You are offline. Name changes need a connection to save." (or "Profile changes" for the birthday) and nothing changes. A failed save shows its reason (an unreachable server reads "Couldn't reach the server. Check your connection and try again.") and keeps what was typed; leaving without "Save" discards the edit, and a reload on either page shows the page above it.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The offline refusals, a failed save, discarding an edit and both reloads are asserted. The one quoted message for an unreachable server is never produced on these pages in a test. Discarding an edit is checked on the Name page only; Birthday uses the same page component.
- **Stated behaviours:**
  - ✅ Offline, saving a name is refused with "You are offline. Name changes need a connection to save.", sends nothing and changes nothing
  - ✅ Offline, saving a birthday is refused with "You are offline. Profile changes need a connection to save." and changes nothing
  - ✅ A failed save shows its reason and keeps what was typed
  - ❌ An unreachable server on save reads "Couldn't reach the server. Check your connection and try again."
  - ✅ Leaving without Save discards the edit
  - ✅ A reload on the Name page shows the page above it
  - ✅ A reload on the Birthday page shows the page above it
- **Tests:**
  - `tests/e2e/offline/needs-a-connection.spec.ts:248` (e2e) [P1] a name change is refused inline and the profile row is unchanged
    - `tests/e2e/offline/needs-a-connection.spec.ts:288`: the exact offline sentence for a name is shown
    - `tests/e2e/offline/needs-a-connection.spec.ts:292`: no request was sent
    - `tests/e2e/offline/needs-a-connection.spec.ts:295`: the typed name is kept
    - `tests/e2e/offline/needs-a-connection.spec.ts:296`: the server row is unchanged
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:788` (component) offline: refuses in the Error box with no request, keeps the typed date and the row
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:799`: the exact offline sentence for a birthday is shown
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:800`: the typed date is kept
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:801`: nothing is written
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:802`: the saved birthday is unchanged
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:599` (component) on a service error: shows the message, keeps the value and the row, clears on the next Save
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:611`: the failure's reason is shown
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:612`: the typed name is kept
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:614`: the saved name is unchanged
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:644` (component) discards the edit without a write, and a reopened page shows the stored name
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:653`: the row still shows the stored name after Back
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:654`: nothing was written
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:657`: the reopened page shows the stored name
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:678` (component) shows Profile, and one back arrow press returns to the top page
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:684`: Profile is shown after a load at the Name page address
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:685`: the Name page is not shown
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:686`: the address is rewritten to Profile
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:825` (component) shows Profile after a reload at /settings/profile/birthday
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:830`: Profile is shown
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:831`: the Birthday page is not shown
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:832`: the address is rewritten to Profile
- **Gaps:**
  - Missing: No test saves a name or birthday with the server unreachable and checks the page reads "Couldn't reach the server. Check your connection and try again."; the sentence is not asserted as text anywhere in the tests.
- **Considered and rejected:**
  - `tests/unit/services/accountDataError.test.ts:65` shows the plain connection sentence for a thrown fetch failure, keeping it as the cause: It tests the shared error mapper under another feature's name and compares the result with the imported constant, so it neither exercises a profile save nor pins the sentence itself.
  - `tests/unit/services/profileService.test.ts:188` throws a failed write with its mapped message: The title names the message, but the assertion checks only the error name and code, and the failure it fakes is a server error, not an unreachable server.
- **Recommendation:** (component) Given the Name page with a changed name, when the save request fails with a network error (TypeError 'Failed to fetch'), then the Error box reads exactly "Couldn't reach the server. Check your connection and try again." and the field still holds what was typed.

---

#### AUTH-21 (P1): With no partner linked, the Partner tab shows "Connect with Your Partner" only once the server, or a saved server answer, has said there is none; until then it reads "Loading partner information...". If that cannot be found out and nothing is saved, it shows "Couldn't load your partner" (with "Try again" online, or "You're offline. Connect to load your partner."), never the connect screen; Settings > Partner then reads "You aren't linked with a partner yet." with a "Go to Partner" row.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Loading, the connect screen after a real or saved answer, the load-error card and the Settings page are all asserted. The card's offline form is checked on the Settings page but never on the Partner tab the requirement names.
- **Stated behaviours:**
  - ✅ "Connect with Your Partner" shows once the server has answered that there is no partner
  - ✅ A saved "no partner" answer also counts: offline it gives no partner and no error
  - ✅ Until an answer arrives the tab reads "Loading partner information..." and not the connect screen
  - ✅ A failed read with nothing saved is a load error, never "no partner", and the Partner tab shows the load-error card instead of the connect screen
  - ✅ The card reads "Couldn't load your partner" with "Try again" online, and the button asks again
  - ❌ On the Partner tab, offline, the card reads "You're offline. Connect to load your partner." with no "Try again"
  - ✅ Settings > Partner reads "You aren't linked with a partner yet." with a "Go to Partner" row once the server says there is none, and shows the load error instead when the read failed
- **Tests:**
  - `tests/e2e/settings/partner-page.spec.ts:88` (e2e) [P1] should read Not linked and open the Partner view from Go to Partner when the server says unlinked
    - `tests/e2e/settings/partner-page.spec.ts:109`: Settings > Partner shows the not-linked line
    - `tests/e2e/settings/partner-page.spec.ts:118`: Go to Partner opens /partner
    - `tests/e2e/settings/partner-page.spec.ts:119`: the Partner tab shows "Connect with Your Partner" after the server answered unlinked
  - `src/components/PartnerView/__tests__/PartnerView.connectReload.test.tsx:135` (component) still shows the loading block on the first load, while nothing has answered
    - `src/components/PartnerView/__tests__/PartnerView.connectReload.test.tsx:140`: the loading line shows while the first read is open
    - `src/components/PartnerView/__tests__/PartnerView.connectReload.test.tsx:141`: the connect screen is not shown meanwhile
    - `src/components/PartnerView/__tests__/PartnerView.connectReload.test.tsx:146`: the connect screen appears once the server answers unlinked
    - `src/components/PartnerView/__tests__/PartnerView.connectReload.test.tsx:147`: the loading line is gone
  - `src/components/PartnerView/__tests__/PartnerView.test.tsx:89` (component) no partner and a failed read: the load-error card, retry reads the partner again
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:93`: the load-error card is shown on the Partner tab
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:94`: the connect screen is not shown
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:98`: the retry button asks for the partner again
  - `src/components/Settings/__tests__/Settings.partner.test.tsx:311` (component) shows the load-error card with the retry line, never the not-linked page
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:319`: the shared card reads "Couldn't load your partner"
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:321`: its button reads "Try again"
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:322`: the not-linked line is absent
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:323`: the Go to Partner row is absent
  - `src/components/Settings/__tests__/Settings.partner.test.tsx:356` (component) offline: says so and offers no retry
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:366`: on Settings > Partner the card reads the offline line
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:367`: no retry button offline
  - `tests/unit/stores/partnerSlice.localCopy.test.ts:134` (unit) read fails with no copy: a load error, not "unlinked", and nothing saved
    - `tests/unit/stores/partnerSlice.localCopy.test.ts:139`: no partner is set
    - `tests/unit/stores/partnerSlice.localCopy.test.ts:140`: the load error is raised
  - `tests/unit/stores/partnerSlice.localCopy.test.ts:175` (unit) a saved "unlinked" copy is shown as unlinked offline
    - `tests/unit/stores/partnerSlice.localCopy.test.ts:181`: no partner
    - `tests/unit/stores/partnerSlice.localCopy.test.ts:182`: no load error, so the connect screen is what shows
- **Gaps:**
  - Missing: The offline wording of the load-error card ("You're offline. Connect to load your partner.", with no "Try again") is asserted only on Settings > Partner. No test draws the Partner tab offline with nothing saved, so the tab passing its own online state to the card is unchecked.
- **Recommendation:** (component) Given the Partner tab with no partner, a load error and the device offline, when it renders, then the card reads "You're offline. Connect to load your partner.", there is no "Try again" button and the connect screen is not shown.

---

#### AUTH-22 (P1): A partner is found only by the full, exact email they sign in with (any letter case): "Find" is disabled until the text looks like an email, runs only when pressed, and editing the box clears the answer. The answer is the account (its name, or the email if no name is chosen) with "Send Request", or "That account is already connected with a partner.", or "No account uses that email..." (also the answer for one's own email), or "Couldn't search just now. Check your connection and try again."

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** An unstubbed browser test, component tests and database tests together assert every answer and rule. The search-failure line is matched on its opening words ("Couldn't search"), not the whole sentence. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ Only the full, exact email finds an account; part of it finds nobody
  - ✅ Letter case and stray spaces do not matter
  - ✅ "Find" is disabled until the text looks like an email
  - ✅ The search runs only when pressed, not while typing
  - ✅ Editing the box clears the answer
  - ✅ A found account shows its name and email with a button that sends the request to it
  - ✅ A found account with no chosen name shows its email once
  - ✅ An already-linked account answers "That account is already connected with a partner." with no request button
  - ✅ No such account answers "No account uses that email..."
  - ✅ One's own email finds nobody, so it gets the same "No account" answer
  - ✅ A failed search shows the "Couldn't search" line, not "No account"
  - ❌ The full sentence "Couldn't search just now. Check your connection and try again." is never asserted: the only check (PartnerConnect.search.test.tsx:149) looks for the words "Couldn't search".
- **Tests:**
  - `tests/e2e/partner/partner-connect.spec.ts:236` (e2e) [P0] the partner search answers taken, missing and found, by exact email only
    - `tests/e2e/partner/partner-connect.spec.ts:264`: the taken sentence is shown for a linked account
    - `tests/e2e/partner/partner-connect.spec.ts:265`: no Send Request button for it
    - `tests/e2e/partner/partner-connect.spec.ts:272`: part of an email returns no row from the server
    - `tests/e2e/partner/partner-connect.spec.ts:273`: the "No account uses that email" sentence is shown
    - `tests/e2e/partner/partner-connect.spec.ts:278`: the exact email in capitals with spaces returns the account
    - `tests/e2e/partner/partner-connect.spec.ts:279`: the found account is shown by name
  - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:72` (component) keeps Find disabled until the box holds an email-shaped address
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:77`: Find is disabled when empty
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:79`: still disabled for a bare word
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:81`: enabled once it looks like an email
  - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:63` (component) does not search while the address is being typed
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:69`: no search is made while typing
  - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:166` (component) drops the answer as soon as the address is edited
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:174`: the shown answer disappears on the next keystroke
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:175`: the stored answer is cleared
  - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:93` (component) found: shows the account with a Send Request button that sends to it
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:104`: the name is shown
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:105`: the email is shown
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:108`: the button sends a request to that account
  - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:112` (component) found without a chosen name: shows the address once, not a seed name
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:120`: the email appears exactly once
  - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:144` (component) error: says the search failed, not that there is no account
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:149`: the error line starting "Couldn't search" is shown
    - `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx:150`: the "No account" line is not shown
  - `supabase/tests/database/31_find_partner_by_email.sql:148` (api) FPE-DB-012: self -- the caller never finds themself
    - `supabase/tests/database/31_find_partner_by_email.sql:124`: FPE-DB-008: another case with surrounding spaces finds the same account
    - `supabase/tests/database/31_find_partner_by_email.sql:130`: FPE-DB-009: a leading part of the email finds nothing
    - `supabase/tests/database/31_find_partner_by_email.sql:155`: FPE-DB-013: a linked account is flagged taken with no id or name
    - `supabase/tests/database/31_find_partner_by_email.sql:89`: FPE-DB-004: a signed-out caller cannot run the search
- **Gaps:**
  - Missing: The full sentence "Couldn't search just now. Check your connection and try again." is never asserted: the only check (PartnerConnect.search.test.tsx:149) looks for the words "Couldn't search".

---

#### AUTH-23 (P1): "Send Request" adds the person under "Sent Requests" as "Pending" with the date sent and empties the search box; there is no control to withdraw it. It is refused offline ("You are offline. Partner requests need a connection to send."), when the sender already has a partner ("You already have a partner"), and when the same request is already pending ("You already have a pending request to this user").

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Sending, the three refusals and their messages are asserted. What the sent row shows beyond the name, the emptied box and the absence of a withdraw control are not.
- **Stated behaviours:**
  - ✅ "Send Request" creates the request and the person appears under Sent Requests
  - ❌ The sent row reads "Pending" with the date sent
  - ❌ The search box is emptied after sending
  - ❌ There is no control to withdraw a sent request
  - ✅ Offline, sending is refused with "You are offline. Partner requests need a connection to send." and nothing is sent
  - ✅ A sender who already has a partner is refused with "You already have a partner" before anything is sent
  - ✅ A request already pending to the same person is refused with "You already have a pending request to this user"
  - ✅ A refusal message is shown on the connect screen
- **Tests:**
  - `tests/e2e/partner/partner-connect.spec.ts:282` (e2e) [P0] A sends B a request, B accepts, and each sees the other as partner with no reload
    - `tests/e2e/partner/partner-connect.spec.ts:315`: the server accepts the new request
    - `tests/e2e/partner/partner-connect.spec.ts:316`: the sender's Sent Requests list names the person
    - `tests/e2e/partner/partner-connect.spec.ts:331`: the found answer is no longer shown after sending
    - `tests/e2e/partner/partner-connect.spec.ts:340`: the stored request is pending
  - `tests/e2e/offline/needs-a-connection.spec.ts:322` (e2e) [P1] send, accept and decline are each refused before any request
    - `tests/e2e/offline/needs-a-connection.spec.ts:382`: the exact offline sentence is shown for send
    - `tests/e2e/offline/needs-a-connection.spec.ts:384`: no write request was sent
  - `tests/unit/api/partnerService.sendRequest.test.ts:109` (unit) still refuses when the caller already has a partner, before inserting
    - `tests/unit/api/partnerService.sendRequest.test.ts:112`: the refusal reads "You already have a partner"
    - `tests/unit/api/partnerService.sendRequest.test.ts:113`: no request row is inserted
  - `tests/unit/api/partnerService.check.test.tsx:137` (unit) rejects a duplicate request with "You already have a pending request to this user"
    - `tests/unit/api/partnerService.check.test.tsx:140`: the server's duplicate error is turned into that sentence
  - `tests/unit/api/partnerService.check.test.tsx:129` (component) %s retains Error instance presentation for non-CHECK errors
    - `tests/unit/api/partnerService.check.test.tsx:134`: a refusal's message is shown in the connect screen's error line
- **Gaps:**
  - Missing: No test checks that the sent row reads "Pending" or shows the date it was sent.
  - Missing: No test checks the email box is empty after sending; the browser test only checks the found answer has gone.
  - Missing: No test checks that a sent request has no withdraw control.
- **Recommendation:** (e2e) Given A has found B on the Partner tab, when A presses Send Request and the request is saved, then the Sent Requests row for B reads "Pending" and "Sent" with today's date, the email box is empty, and the row has no button.

---

#### AUTH-24 (P2): Requests received are listed with the sender's name (or email), the date, and "Accept" and "Decline". The sent and received lists load only while online, and a failed load shows no requests at all instead of an error.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The sender's name, the two buttons and the online-only read are asserted. The email fallback on the received list, the date and the on-screen result of a failed load are not.
- **Stated behaviours:**
  - ✅ A received request is listed with the sender's chosen name
  - ❌ A received request from someone with no chosen name shows their email
  - ❌ Each received request shows its date
  - ✅ Each received request has "Accept" and "Decline"
  - ✅ The sent and received lists are read only while online
  - ❌ A failed load shows no requests and no error on screen
- **Tests:**
  - `src/components/PartnerView/__tests__/PartnerConnect.requests.test.tsx:49` (component) names the other person on each list, by chosen name or else by email
    - `src/components/PartnerView/__tests__/PartnerConnect.requests.test.tsx:65`: the received list shows the sender's name
    - `src/components/PartnerView/__tests__/PartnerConnect.requests.test.tsx:63`: the sent list shows an email when there is no name
    - `src/components/PartnerView/__tests__/PartnerConnect.requests.test.tsx:66`: "Unknown User" is never shown
  - `tests/e2e/partner/partner-connect.spec.ts:282` (e2e) [P0] A sends B a request, B accepts, and each sees the other as partner with no reload
    - `tests/e2e/partner/partner-connect.spec.ts:358`: the server's list for the receiver names the sender with name and email
    - `tests/e2e/partner/partner-connect.spec.ts:367`: the receiver's Received Requests list names the sender
  - `tests/e2e/offline/needs-a-connection.spec.ts:322` (e2e) [P1] send, accept and decline are each refused before any request
    - `tests/e2e/offline/needs-a-connection.spec.ts:365`: the Accept button is shown for the received request
    - `tests/e2e/offline/needs-a-connection.spec.ts:382`: pressing Accept and then Decline each answers on screen
  - `src/components/PartnerView/__tests__/PartnerView.test.tsx:251` (component) reads the partner on mount and the pending requests while online
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:255`: the requests are read once while online
  - `src/components/PartnerView/__tests__/PartnerView.test.tsx:259` (component) does not read the pending requests offline
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:264`: the requests are not read offline
  - `tests/unit/api/partnerService.pendingRequests.test.ts:123` (unit) answers empty lists when the RPC fails, as before
    - `tests/unit/api/partnerService.pendingRequests.test.ts:126`: a failed read answers two empty lists instead of throwing
- **Gaps:**
  - Missing: The email shown for a sender with no chosen name is asserted only on the Sent list, not the Received list.
  - Missing: No test checks the date on a received request.
  - Missing: No test draws the screen after a failed load: only the service answering empty lists is tested, not that no list and no error line appear.
- **Recommendation:** (component) Given the real store on the Partner tab, when the pending-requests read fails, then neither list is drawn and no error line shows; and given a received request from a sender with no chosen name, then the row shows their email and "Sent" with the request's date beside Accept and Decline.

---

#### AUTH-25 (P1): "Accept" links the two accounts: the accepter's Partner tab switches to the partner's name, and the sender's open app, on any screen, picks up the link without a reload.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** An unstubbed two-browser test asserts the server link, the accepter's screen and the sender picking up the link while sitting on Love Notes with no reload. "Any screen" is shown on that one screen, which has no listener of its own.
- **Stated behaviours:**
  - ✅ "Accept" links the two accounts on the server, each to the other
  - ✅ The accepter's Partner tab switches to the partner's name and the connect screen goes
  - ✅ The sender's open app, on a screen other than Partner and with no reload, picks up the link
  - ✅ The accepting device tells the sender about the link, and the listener re-reads the partner when told
- **Tests:**
  - `tests/e2e/partner/partner-connect.spec.ts:282` (e2e) [P0] A sends B a request, B accepts, and each sees the other as partner with no reload
    - `tests/e2e/partner/partner-connect.spec.ts:375`: the receiver's server row names the sender as partner
    - `tests/e2e/partner/partner-connect.spec.ts:376`: the sender's server row names the receiver
    - `tests/e2e/partner/partner-connect.spec.ts:383`: the accepter's Partner tab is headed with the sender's name
    - `tests/e2e/partner/partner-connect.spec.ts:384`: the connect screen is gone
    - `tests/e2e/partner/partner-connect.spec.ts:394`: the sender's app, waiting on Love Notes and never reloaded, now holds the partner
    - `tests/e2e/partner/partner-connect.spec.ts:399`: the sender's Love Notes names the new partner
  - `tests/e2e/partner/partner-connect.spec.ts:402` (e2e) [P0] after B accepts, a love note reaches each side live, on a thread A joined unlinked
    - `tests/e2e/partner/partner-connect.spec.ts:426`: the sender's open app learns of the link without a reload
  - `tests/unit/stores/partnerSlice.acceptAnnounce.test.ts:64` (unit) tells the sender and re-arms this device once the accept succeeds
    - `tests/unit/stores/partnerSlice.acceptAnnounce.test.ts:70`: the link is announced to the sender exactly once
  - `src/hooks/__tests__/usePartnerLinkListener.test.ts:72` (unit) re-reads the partner and the requests when the partner-linked broadcast arrives
    - `src/hooks/__tests__/usePartnerLinkListener.test.ts:80`: the partner is read again on the announcement
    - `src/hooks/__tests__/usePartnerLinkListener.test.ts:81`: the requests are read again

---

#### AUTH-26 (P1): Accept and Decline are refused offline ("You are offline. Partner requests need a connection to accept." / "...to decline."). Accepting when either person already has a partner shows "This request can no longer be accepted: one of you already has a partner."; any other failure shows an error line above the connect heading; "Decline" removes the request from the list.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The offline refusals, the already-has-a-partner message and the general error line are asserted. A successful Decline is never run through the screen or the store. The error line's place above the heading is not measured.
- **Stated behaviours:**
  - ✅ Offline, Accept is refused with "You are offline. Partner requests need a connection to accept." and nothing is sent
  - ✅ Offline, Decline is refused with "...to decline." and the request stays
  - ✅ Accepting when either person already has a partner shows "This request can no longer be accepted: one of you already has a partner."
  - ✅ Any other failure shows an error line on the connect screen
  - ❌ "Decline" (online) removes the request from the list
- **Tests:**
  - `tests/e2e/offline/needs-a-connection.spec.ts:322` (e2e) [P1] send, accept and decline are each refused before any request
    - `tests/e2e/offline/needs-a-connection.spec.ts:382`: the exact offline sentence is shown for accept and for decline
    - `tests/e2e/offline/needs-a-connection.spec.ts:384`: no write request was sent
    - `tests/e2e/offline/needs-a-connection.spec.ts:389`: the request is still listed
    - `tests/e2e/offline/needs-a-connection.spec.ts:390`: the server holds the same requests as before
  - `tests/unit/api/partnerService.check.test.tsx:156` (component) %s is refused before any request, with the offline reason in the rendered caller
    - `tests/unit/api/partnerService.check.test.tsx:167`: the offline sentence with the right verb is shown
    - `tests/unit/api/partnerService.check.test.tsx:171`: nothing was sent
  - `tests/unit/api/partnerService.check.test.tsx:207` (component) shows the explanation in the rendered caller
    - `tests/unit/api/partnerService.check.test.tsx:213`: the already-has-a-partner explanation is shown on screen
  - `tests/unit/api/partnerService.check.test.tsx:199` (unit) rejects with the explanation as an Error
    - `tests/unit/api/partnerService.check.test.tsx:204`: the server's refusal is turned into the explanation
  - `tests/unit/api/partnerService.check.test.tsx:120` (component) %s retains plain non-CHECK caller fallback
    - `tests/unit/api/partnerService.check.test.tsx:125`: another failure shows "Failed to accept/decline partner request" in the error line
- **Gaps:**
  - Missing: The server half is proven (a decline marks the row declined, and the pending-requests read omits declined rows), but no browser or component test taps Decline online and checks the row leaves Received Requests, and no store test covers declinePartnerRequest reloading the lists.
- **Recommendation:** (e2e) Given B has a pending request from A on the Partner tab, when B presses Decline and the decline call succeeds, then A's row leaves Received Requests, no error line shows, and the server row reads declined.

---

#### AUTH-27 (P2): Once linked, the Partner tab is headed with the partner's name ("Partner" if they never chose one), and Settings > Partner shows their Name, Email and, when known, "Linked since", all read-only. These show from the saved copy offline and after a failed refresh, and nowhere is there a way to unlink.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The heading, the fallback name, the three read-only rows and the saved copy offline and after a failed refresh are all asserted. "Nowhere a way to unlink" is checked on the Settings page only.
- **Stated behaviours:**
  - ✅ Once linked, the Partner tab is headed with the partner's name and the connect screen is gone
  - ✅ A partner who never chose a name is shown as "Partner"
  - ✅ Settings > Partner shows Name, Email and Linked since
  - ✅ Linked since is hidden when the link date is not known
  - ✅ The rows are read-only (no button)
  - ✅ The partner shows from the saved copy offline
  - ✅ The partner stays shown after a failed refresh, with no load error
  - ✅ Settings > Partner offers no way to unlink (its card has no button)
  - ❌ The Partner tab offers no way to unlink
- **Tests:**
  - `src/components/PartnerView/__tests__/PartnerView.test.tsx:118` (component) a partner: the partner's name, then the card
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:122`: the page heading is the partner's name
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:124`: the connect screen is not shown
  - `tests/unit/api/partnerServiceDisplayName.test.ts:158` (unit) renders %s as the neutral default
    - `tests/unit/api/partnerServiceDisplayName.test.ts:171`: a partner with no chosen name is named "Partner"
  - `src/components/Settings/__tests__/Settings.partner.test.tsx:176` (component) opens at /settings/partner with Name, Email and Linked since as read-only rows
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:188`: the Name row shows the partner's name
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:190`: the Email row shows their email
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:193`: Linked since shows the link date
  - `src/components/Settings/__tests__/Settings.partner.test.tsx:233` (component) shows a saved copy, linked, when the read since failed
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:241`: the partner is still shown
    - `src/components/Settings/__tests__/Settings.partner.test.tsx:242`: no load-error card
  - `tests/e2e/settings/partner-page.spec.ts:28` (e2e) [P1] should show the partner on the row and Name and Email, but no Linked since, for a linked pool couple
    - `tests/e2e/settings/partner-page.spec.ts:54`: Name shows the partner
    - `tests/e2e/settings/partner-page.spec.ts:55`: Email shows their email
    - `tests/e2e/settings/partner-page.spec.ts:56`: no Linked since row when the date is unknown
    - `tests/e2e/settings/partner-page.spec.ts:57`: the card holds no button
  - `tests/e2e/offline/partner-offline-copy.spec.ts:29` (e2e) [P1] a linked user sees the saved partner offline, never the Connect UI
    - `tests/e2e/offline/partner-offline-copy.spec.ts:63`: offline, the tab is headed with the saved partner's name
    - `tests/e2e/offline/partner-offline-copy.spec.ts:64`: the connect screen is not shown
    - `tests/e2e/offline/partner-offline-copy.spec.ts:67`: no load error
  - `tests/unit/stores/partnerSlice.localCopy.test.ts:123` (unit) read fails with a copy: keeps the saved partner and leaves the copy untouched
    - `tests/unit/stores/partnerSlice.localCopy.test.ts:129`: the saved partner is kept after the failed read
    - `tests/unit/stores/partnerSlice.localCopy.test.ts:130`: no load error is raised
- **Gaps:**
  - Missing: No test checks that the linked Partner tab has no unlink control; the absence of any button is asserted only for the Settings > Partner card.
- **Recommendation:** (component) Given the Partner tab with a partner loaded, when it renders, then no button or link named unlink, disconnect or remove partner is present.

---

#### AUTH-28 (P0): Server rule: a signed-in person can read only their own profile and their partner's, and can change only their own name and birthday. They cannot change the stored email or who their partner is, and signing in never overwrites a chosen name.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Database tests and API tests assert an allowed and a refused case for reads, for the name, the email and the partner link, and that auth-side updates keep a chosen name; the birthday write is granted in the database test and accepted by the server in a browser test.
- **Stated behaviours:**
  - ✅ A signed-in person can read their own profile and their partner's
  - ✅ They cannot read an outsider's profile, and a signed-out caller reads none
  - ✅ They can change their own name
  - ✅ They can change their own birthday
  - ✅ They cannot change their partner's profile
  - ✅ They cannot change the stored email, alone or bundled with a name
  - ✅ They cannot change who their partner is
  - ✅ A sign-in side update (an email change or a name in the sign-in metadata) never overwrites a chosen name
- **Tests:**
  - `supabase/tests/database/30_photos_and_users_rls.sql:171` (api) USR-DB-011: a user sees their own profile
    - `supabase/tests/database/30_photos_and_users_rls.sql:173`: USR-DB-012: the partner's profile is readable
    - `supabase/tests/database/30_photos_and_users_rls.sql:177`: USR-DB-014: an outsider's profile is not
    - `supabase/tests/database/30_photos_and_users_rls.sql:202`: USR-DB-015: an unlinked user sees only their own profile
    - `supabase/tests/database/30_photos_and_users_rls.sql:221`: USR-DB-016: a signed-out caller sees no profiles
  - `supabase/tests/database/25_profile_name_email_ownership.sql:213` (api) PROF-DB-021: the owner can set its own display_name
    - `supabase/tests/database/25_profile_name_email_ownership.sql:123`: PROF-DB-035: signed-in users may update birthday
    - `supabase/tests/database/25_profile_name_email_ownership.sql:219`: PROF-DB-022: the chosen name persisted
    - `supabase/tests/database/25_profile_name_email_ownership.sql:225`: PROF-DB-023: the owner cannot rewrite its email
    - `supabase/tests/database/25_profile_name_email_ownership.sql:236`: PROF-DB-024: a combined name-plus-email change is refused
    - `supabase/tests/database/25_profile_name_email_ownership.sql:250`: PROF-DB-026: the owner cannot change its partner link
    - `supabase/tests/database/25_profile_name_email_ownership.sql:260`: PROF-DB-027: a write against the partner's row matches no row
    - `supabase/tests/database/25_profile_name_email_ownership.sql:269`: PROF-DB-028: the partner's name is untouched
    - `supabase/tests/database/25_profile_name_email_ownership.sql:292`: PROF-DB-029: an auth email change keeps the chosen name
    - `supabase/tests/database/25_profile_name_email_ownership.sql:312`: PROF-DB-030: a name in auth metadata does not overwrite the chosen name
  - `tests/api/profile-name-email-ownership.spec.ts:43` (api) [P0] the owner sets its own name and cannot rewrite its email mirror
    - `tests/api/profile-name-email-ownership.spec.ts:93`: the name change is accepted over the API
    - `tests/api/profile-name-email-ownership.spec.ts:103`: an email change is refused
    - `tests/api/profile-name-email-ownership.spec.ts:120`: a combined change is refused whole
  - `tests/api/profile-name-email-ownership.spec.ts:130` (api) [P0] the owner cannot write the partner profile row
    - `tests/api/profile-name-email-ownership.spec.ts:171`: the caller can read the partner's row
    - `tests/api/profile-name-email-ownership.spec.ts:185`: the write changes no row
    - `tests/api/profile-name-email-ownership.spec.ts:192`: the partner's profile is identical afterwards
  - `tests/e2e/settings/birthdays-wedding.spec.ts:172` (e2e) [P1] a birthday the partner saves in Settings shows on this Home after reload
    - `tests/e2e/settings/birthdays-wedding.spec.ts:232`: the server accepts the owner's birthday write
    - `tests/e2e/settings/birthdays-wedding.spec.ts:255`: the other partner reads the saved birthday

---

#### AUTH-29 (P0): Server rule: a person can create a partner request only as themselves, never to themselves, and only one pending request to the same person; they can see only requests they sent or received and cannot edit one directly. The pending-requests list returns only the caller's own pending requests, with the other person's name and email.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The list function, the no-direct-edit rule and the no-self-request rule have allowed and refused cases at the server. Creating as someone else, the one-pending-request limit and direct reads of the table have no refused case tested at the server.
- **Stated behaviours:**
  - ✅ A person can create a request as themselves
  - ❌ A request created in someone else's name is refused
  - ✅ A request to oneself is refused
  - ❌ A second pending request to the same person is refused
  - ❌ Reading the requests table directly shows only requests the person sent or received
  - ✅ A request cannot be edited directly, not even by its recipient
  - ✅ The pending-requests list returns only the caller's own pending requests (not another pair's, not a declined one)
  - ✅ Each listed request carries the other person's name and email
  - ✅ A signed-out caller cannot read the list
- **Tests:**
  - `supabase/tests/database/32_my_pending_partner_requests.sql:121` (api) MPR-DB-007: exactly my two pending requests, newest first -- not another pair's, not a declined one
    - `supabase/tests/database/32_my_pending_partner_requests.sql:93`: MPR-DB-004: a signed-out caller cannot call the list
    - `supabase/tests/database/32_my_pending_partner_requests.sql:101`: MPR-DB-005: no identity gets no requests
    - `supabase/tests/database/32_my_pending_partner_requests.sql:127`: MPR-DB-008: a sent request names the recipient with their email
    - `supabase/tests/database/32_my_pending_partner_requests.sql:135`: MPR-DB-009: a received request carries the sender's email and no name when none was chosen
    - `supabase/tests/database/32_my_pending_partner_requests.sql:181`: MPR-DB-013: the recipient sees the same request, naming the sender
    - `supabase/tests/database/32_my_pending_partner_requests.sql:188`: MPR-DB-014: a stranger sees only their own request
  - `supabase/tests/database/18_function_execute_grants.sql:354` (api) FN-REQ-004: the recipient cannot rewrite from_user_id to a third party
    - `supabase/tests/database/18_function_execute_grants.sql:334`: FN-REQ-001: the requests table has no update rule
    - `supabase/tests/database/18_function_execute_grants.sql:342`: FN-REQ-002: signed-in users cannot update requests
  - `tests/api/check-constraint-error-mapping.spec.ts:262` (api) [P1] no_self_requests rejects with an envelope the mapper turns into the generic sentence
    - `tests/api/check-constraint-error-mapping.spec.ts:286`: the server refuses a request to oneself
    - `tests/api/check-constraint-error-mapping.spec.ts:287`: with the check-violation code
    - `tests/api/check-constraint-error-mapping.spec.ts:288`: naming the no-self-requests rule
  - `tests/e2e/partner/partner-connect.spec.ts:282` (e2e) [P0] A sends B a request, B accepts, and each sees the other as partner with no reload
    - `tests/e2e/partner/partner-connect.spec.ts:315`: a request sent as oneself to another person is accepted by the server
- **Gaps:**
  - Missing: No server test tries to create a request in someone else's name and checks it is refused.
  - Missing: No server test creates a second pending request to the same person and checks it is refused.
  - Missing: No server test reads the requests table directly as a third person and checks they see none of another pair's requests (only the list function is tested).
- **Considered and rejected:**
  - `tests/unit/api/partnerService.check.test.tsx:137` rejects a duplicate request with "You already have a pending request to this user": The duplicate error is faked by the test's own stand-in for the server, so it shows how the app words the refusal, not that the database refuses a second pending request.
  - `tests/unit/api/partnerService.sendRequest.test.ts:103` never reads the target user row, which the users policy hides: The insert rule (only as oneself) is re-implemented inside the test's fake client; the real database rule is never asked.
- **Recommendation:** (api) Given users A, B and C in the database test, when A inserts a request with B as the sender, then it is refused (42501); when A inserts a second pending request to B, then it is refused (23505); and when C selects from partner_requests, then C sees none of the A-B rows while A and B each see theirs.

---

#### AUTH-30 (P0): Server rule: only the person a request was sent to can accept or decline it, and only while it is pending; accepting is refused if either person already has a partner. Accepting links both accounts and declines every other pending request involving either of them; a new request queues a push and a bell line for the person asked, an acceptance does the same for the asker, and a decline sends nothing.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Who may accept, the link, the auto-decline and every push and bell outcome are asserted at the database and over the API. Three refusals the rule states (a third person declining, a request no longer pending, an already-partnered pair) are never asked of the server.
- **Stated behaviours:**
  - ✅ The person a request was sent to can accept it; a signed-in third person and a signed-out caller cannot, and nothing changes for them
  - ✅ The person a request was sent to can decline it; a signed-out caller cannot
  - ❌ A signed-in person who is not the recipient cannot decline
  - ❌ Accepting or declining a request that is no longer pending is refused
  - ❌ Accepting is refused if either person already has a partner
  - ✅ Accepting links both accounts to each other
  - ✅ Accepting declines the other pending request to the accepter and leaves unrelated requests pending
  - ✅ A new request queues a push for the person asked, on their devices only
  - ✅ A new request adds a bell line for the person asked
  - ✅ An acceptance queues a push and adds a bell line for the asker
  - ✅ A decline, and a request the accept declined, send nothing
- **Tests:**
  - `supabase/tests/database/18_function_execute_grants.sql:319` (api) FN-GUARD-006: accept_partner_request rejects a signed-in non-recipient
    - `supabase/tests/database/18_function_execute_grants.sql:284`: FN-GUARD-001: a signed-out accept is refused
    - `supabase/tests/database/18_function_execute_grants.sql:291`: FN-GUARD-002: no link was created by it
    - `supabase/tests/database/18_function_execute_grants.sql:297`: FN-GUARD-003: the request is still pending
    - `supabase/tests/database/18_function_execute_grants.sql:304`: FN-GUARD-004: a signed-out decline is refused
    - `supabase/tests/database/18_function_execute_grants.sql:310`: FN-GUARD-005: the request is still pending
    - `supabase/tests/database/18_function_execute_grants.sql:365`: FN-GUARD-007: the recipient can accept
    - `supabase/tests/database/18_function_execute_grants.sql:372`: FN-GUARD-008: the link points at the original sender
  - `supabase/tests/database/35_push_devices.sql:765` (api) PUSH-DB-102: the accept linked a and b to each other, auto-declined c's request to b (which queued nothing) and left c's request to d pending
    - `supabase/tests/database/35_push_devices.sql:741`: PUSH-DB-099: each new pending request queues one push call
    - `supabase/tests/database/35_push_devices.sql:761`: PUSH-DB-101: accepting queues one acceptance push call for that request only
    - `supabase/tests/database/35_push_devices.sql:785`: PUSH-DB-103: declining queues nothing
  - `supabase/tests/database/55_notification_kinds.sql:156` (api) NOTIF-KIND-008: a pending request adds an item for the asked person, from the asker
    - `supabase/tests/database/55_notification_kinds.sql:174`: NOTIF-KIND-011: a decline adds no acceptance line
    - `supabase/tests/database/55_notification_kinds.sql:185`: NOTIF-KIND-012: an acceptance adds a bell line for the asker
  - `tests/api/push-partner-activity-trigger.spec.ts:431` (api) [P0] a request records on the asked person's devices only, and its acceptance on the asker's only; a decline and the auto-declined requests record none
    - `tests/api/push-partner-activity-trigger.spec.ts:447`: the request's push is recorded for the asked person's two devices only
    - `tests/api/push-partner-activity-trigger.spec.ts:454`: its text names the asker
    - `tests/api/push-partner-activity-trigger.spec.ts:482`: the acceptance's push is recorded for the asker's device only
    - `tests/api/push-partner-activity-trigger.spec.ts:494`: the recipient can decline
    - `tests/api/push-partner-activity-trigger.spec.ts:500`: the accepted, auto-declined and declined requests end in those states
    - `tests/api/push-partner-activity-trigger.spec.ts:508`: the auto-declined request recorded no acceptance push
    - `tests/api/push-partner-activity-trigger.spec.ts:509`: the declined request recorded none
  - `tests/e2e/partner/partner-connect.spec.ts:282` (e2e) [P0] A sends B a request, B accepts, and each sees the other as partner with no reload
    - `tests/e2e/partner/partner-connect.spec.ts:375`: after Accept the receiver's server row names the sender
    - `tests/e2e/partner/partner-connect.spec.ts:376`: and the sender's names the receiver
- **Gaps:**
  - Missing: No server test has a signed-in person who is not the recipient try to decline.
  - Missing: No server test accepts or declines a request that was already accepted or declined and checks it is refused.
  - Missing: No server test accepts a request when the sender or the recipient already has a partner and checks it is refused.
- **Considered and rejected:**
  - `tests/unit/api/partnerService.check.test.tsx:199` rejects with the explanation as an Error: The 'One or both users already have a partner' refusal is supplied by the test's stand-in for the server, so the server rule itself is not exercised.
- **Recommendation:** (api) Given a pending request from A to B in the database test, when signed-in C calls decline_partner_request, then it raises 'Only the recipient can decline a partner request'; given A is already linked to D, when B accepts, then it raises 'One or both users already have a partner' and no link is made; and given the request was already accepted, when B accepts or declines it again, then it is refused.

### Home and dates

#### HOME-01 (P1): Today's message is picked from the calendar date alone, so the same day always gives the same message on that device. The pool is the 365 built-in messages (put on the device at first start) plus the account's own custom messages that are not drafts, and the pick for each day is remembered on the device.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Unit tests prove the date-only pick, the first-start seeding, custom messages joining the pool and the remembered pick, and one browser test sees the same message for the same day. Nothing checks that the built-in list has 365 messages or that a draft custom message is kept out of the pick.
- **Stated behaviours:**
  - ✅ The same calendar date always gives the same message on the device
  - ✅ The built-in messages are put on the device at first start and become the pool
  - ❌ There are exactly 365 built-in messages
  - ✅ The account's own custom messages are in the pool
  - ❌ A custom message that is a draft is left out of the daily pick
  - ✅ The pick for each day is remembered on the device and reused
- **Tests:**
  - `tests/unit/utils/messageRotation.test.ts:75` (unit) is deterministic — same date always returns same message
    - `tests/unit/utils/messageRotation.test.ts:80`: Two picks for one date from the same pool return the same message
  - `tests/e2e/account-data/account-data.spec.ts:182` (e2e) [P1] favorites stay separate across A/B/A: B sees none of A's, and B's changes leave A's alone
    - `tests/e2e/account-data/account-data.spec.ts:207`: A second account signing in on the same device the same day is shown the same message id
  - `tests/unit/stores/settingsSlice.initializeApp.test.ts:233` (unit) seeds the bundled defaults when IndexedDB has no messages
    - `tests/unit/stores/settingsSlice.initializeApp.test.ts:236`: The built-in messages are loaded once when the device holds none
    - `tests/unit/stores/settingsSlice.initializeApp.test.ts:238`: They are written to the device store as non-custom messages
  - `tests/unit/stores/settingsSlice.initializeApp.test.ts:301` (unit) adds the signed-in account’s saved custom messages and favorites to the pool
    - `tests/unit/stores/settingsSlice.initializeApp.test.ts:314`: The pool holds the built-in message plus the account's saved custom message
  - `tests/unit/stores/updateCurrentMessageStaleCache.test.ts:91` (unit) still honours a cached id that IS in the pool
    - `tests/unit/stores/updateCurrentMessageStaleCache.test.ts:96`: Premise: the date alone would pick a different message
    - `tests/unit/stores/updateCurrentMessageStaleCache.test.ts:102`: The message remembered for today is the one shown
    - `tests/unit/stores/updateCurrentMessageStaleCache.test.ts:103`: The remembered pick stays stored
  - `tests/unit/stores/persistedEvents.test.ts:131` (unit) leaves the surrounding persisted keys intact when it strips events
    - `tests/unit/stores/persistedEvents.test.ts:140`: The remembered picks are read back from the saved browser storage on start
- **Gaps:**
  - Missing: There are exactly 365 built-in messages
  - Missing: A custom message that is a draft is left out of the daily pick
- **Considered and rejected:**
  - `tests/unit/services/dbSchema.v15MessageData.test.ts:251` keeps the rotation identical: same pool order, same message every day: Its comment speaks of inactive custom rows being filtered out, but the test applies that filter itself (lines 261 and 268); the app code that leaves drafts out of the pick is never run.
- **Recommendation:** (unit) Given a pool of built-in messages plus one custom message marked as a draft, on a date whose pick would land on the draft, when the daily message is chosen, then the draft is never shown; and given the bundled message list, when it is loaded, then it holds exactly 365 messages.

---

#### HOME-02 (P2): The message card shows a category label (Why I Love You, Beautiful Memory, Daily Affirmation, Our Future, Special Message), the text, a heart button, a share button and the hint "Swipe left or right to see other messages". Share opens the phone's share sheet; where there is none it copies the text and shows "Message copied to clipboard!".

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Tests show one of the five labels, the text and the heart button. No test touches the share button, the share sheet, the copy fallback with its message, the swipe hint or the other four labels.
- **Stated behaviours:**
  - ✅ A "Why I Love You" label shows on a reason message
  - ❌ The other four labels (Beautiful Memory, Daily Affirmation, Our Future, Special Message) show for their categories
  - ✅ The message text shows on the card
  - ✅ A heart button shows on the card
  - ❌ A share button shows on the card
  - ❌ The hint "Swipe left or right to see other messages" shows
  - ❌ Share opens the phone's share sheet
  - ❌ Where there is no share sheet, Share copies the text and shows "Message copied to clipboard!"
- **Tests:**
  - `tests/unit/components/DailyMessage.favoriteError.test.tsx:83` (component) labels a reason message "Why I Love You" with a lucide heart and no emoji
    - `tests/unit/components/DailyMessage.favoriteError.test.tsx:89`: The label reads "Why I Love You" for a reason message
    - `tests/unit/components/DailyMessage.favoriteError.test.tsx:90`: The label text is exactly "Why I Love You"
    - `tests/unit/components/DailyMessage.favoriteError.test.tsx:91`: The label carries the heart icon
  - `tests/unit/components/DailyMessage.favoriteError.test.tsx:72` (component) shows no alert when there is no error
    - `tests/unit/components/DailyMessage.favoriteError.test.tsx:77`: The message text is rendered on the card
  - `tests/e2e/account-data/cross-device.spec.ts:118` (e2e) [P1] a favorite made in one context appears in a fresh one
    - `tests/e2e/account-data/cross-device.spec.ts:137`: The heart button is on Home, named "Add to favorites"
    - `tests/e2e/account-data/cross-device.spec.ts:149`: The card shows message text
- **Gaps:**
  - Missing: The other four labels (Beautiful Memory, Daily Affirmation, Our Future, Special Message) show for their categories
  - Missing: A share button shows on the card
  - Missing: The hint "Swipe left or right to see other messages" shows
  - Missing: Share opens the phone's share sheet
  - Missing: Where there is no share sheet, Share copies the text and shows "Message copied to clipboard!"
- **Recommendation:** (component) Given the daily message card on a device with no share sheet, when Share is tapped, then the message text is copied and "Message copied to clipboard!" is shown; given a share sheet exists, then it opens with the message text; and the card shows the share button, the swipe hint and the right label for each of the five categories.

---

#### HOME-03 (P2): Swiping left (or the left arrow key) shows the previous day's message, and swiping right goes back toward today. You can go back at most 30 days, never earlier than the couple's start date, never past today, and reopening the app returns to today.

- **Coverage:** UNIT-ONLY ⚠️
- **Priority basis:** inferred
- **Why:** Only unit tests exist, and they prove just the two limits (30 days, and the couple start date). The swipe, the arrow key, the stop at today and the return to today on reopening are things on the screen that no test drives.
- **Stated behaviours:**
  - ❌ Swiping left shows the previous day's message
  - ❌ The left arrow key shows the previous day's message
  - ❌ Swiping right goes back toward today
  - ✅ You can go back at most 30 days
  - ✅ You can never go back earlier than the couple's start date
  - ❌ You can never go forward past today
  - ❌ Reopening the app returns to today
- **Tests:**
  - `tests/unit/utils/messageRotation.test.ts:157` (unit) caps at 30 even if configured higher
    - `tests/unit/utils/messageRotation.test.ts:162`: The number of days you can go back is capped at 30
  - `tests/unit/utils/messageRotation.test.ts:140` (unit) returns whole days since the couple start when less than 30
    - `tests/unit/utils/messageRotation.test.ts:144`: A couple 10 days in can go back 10 days, not 30
  - `tests/unit/stores/coupleSettings.test.ts:397` (unit) stops at the start: five days in, index 5 cannot go further back
    - `tests/unit/stores/coupleSettings.test.ts:400`: At the start date, going further back is refused
    - `tests/unit/stores/coupleSettings.test.ts:402`: One day short of it, going back is allowed
  - `tests/unit/stores/coupleSettings.test.ts:421` (unit) without a start (%s) the configured cap applies
    - `tests/unit/stores/coupleSettings.test.ts:427`: One day short of the 30-day cap, going back is allowed
    - `tests/unit/stores/coupleSettings.test.ts:429`: At the 30-day cap, going back is refused
- **Gaps:**
  - Missing: Swiping left shows the previous day's message
  - Missing: The left arrow key shows the previous day's message
  - Missing: Swiping right goes back toward today
  - Missing: You can never go forward past today
  - Missing: Reopening the app returns to today
- **Considered and rejected:**
  - `tests/e2e/home/persisted-events-strip.spec.ts:120` [P1] stripping the stale key leaves the rest of the persisted blob working: Its comment (lines 150-154) says the app resets to today after start, but states this is deliberately not asserted.
- **Recommendation:** (component) Given Home on today's message with earlier days available, when the card is dragged left or the left arrow key is pressed, then yesterday's message shows; when it is dragged right or the right arrow key is pressed, then it moves back toward today and cannot go past today; and when the app is reopened, then today's message shows.

---

#### HOME-04 (P2): Tapping the heart saves or removes a favourite on the account (server first), fills the heart and follows the account to other devices; favourites are private to the person. Offline it is refused with "You are offline. Favorites need a connection to save." beside the buttons and the heart does not change; any other failure shows its reason there until the message changes.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Saving, removing, following the account and privacy are proven in the browser and at the database. The offline refusal is proven only in pieces (the exact sentence is typed in by the tests, never produced by an offline tap), and no test shows another failure's reason or that it clears when the message changes.
- **Stated behaviours:**
  - ✅ Tapping the heart saves the favourite on the account (server first) and fills the heart
  - ✅ Tapping it again removes the favourite
  - ✅ The favourite follows the account to another device
  - ✅ Favourites are private to the person: the owner can read, add and remove theirs, and the partner or a stranger cannot read or forge them
  - ✅ Offline, the tap is refused before anything is sent and the heart does not change
  - ✅ An error sentence held by the app shows beside the buttons
  - ❌ A real offline tap produces exactly "You are offline. Favorites need a connection to save."
  - ❌ Any other failure shows its reason beside the buttons
  - ❌ The failure message stays until the message changes
- **Tests:**
  - `tests/e2e/account-data/cross-device.spec.ts:118` (e2e) [P1] a favorite made in one context appears in a fresh one
    - `tests/e2e/account-data/cross-device.spec.ts:145`: The tap writes the favourite to the server (201)
    - `tests/e2e/account-data/cross-device.spec.ts:146`: The heart then reads "Remove from favorites"
    - `tests/e2e/account-data/cross-device.spec.ts:156`: A fresh browser signed in to the same account shows the same message as a favourite
  - `tests/e2e/account-data/account-data.spec.ts:182` (e2e) [P1] favorites stay separate across A/B/A: B sees none of A's, and B's changes leave A's alone
    - `tests/e2e/account-data/account-data.spec.ts:197`: The second account's server read holds none of the first account's favourites
    - `tests/e2e/account-data/account-data.spec.ts:210`: The second account sees the heart unfilled on the same message
    - `tests/e2e/account-data/account-data.spec.ts:231`: A second tap turns the heart back to "Add to favorites"
    - `tests/e2e/account-data/account-data.spec.ts:232`: The removed favourite is gone from that account's saved copy
    - `tests/e2e/account-data/account-data.spec.ts:238`: The first account gets its own favourite back on sign-in
  - `supabase/tests/database/27_local_data_tables.sql:199` (api) LD-DB-039: the partner reads no favorites
    - `supabase/tests/database/27_local_data_tables.sql:190`: Allowed: the owner reads their own favourite
    - `supabase/tests/database/27_local_data_tables.sql:208`: Denied: a stranger reads none of them
    - `supabase/tests/database/27_local_data_tables.sql:225`: Denied: the partner cannot insert a favourite as the owner
    - `supabase/tests/database/27_local_data_tables.sql:261`: Denied: a stranger's delete removes nothing
    - `supabase/tests/database/27_local_data_tables.sql:338`: Allowed: the owner deletes their own favourite
  - `tests/unit/services/accountDataApis.test.ts:101` (unit) %s refuses offline with an AccountDataError before any request
    - `tests/unit/services/accountDataApis.test.ts:115`: Adding or removing a favourite offline fails with the offline code
    - `tests/unit/services/accountDataApis.test.ts:117`: No request is sent
  - `tests/unit/stores/accountDataSlices.test.ts:376` (unit) offline: shows the reason and changes nothing
    - `tests/unit/stores/accountDataSlices.test.ts:379`: The store holds an offline reason for the screen
    - `tests/unit/stores/accountDataSlices.test.ts:380`: Nothing is saved on the device
    - `tests/unit/stores/accountDataSlices.test.ts:381`: The message is not marked as a favourite
  - `tests/unit/components/DailyMessage.favoriteError.test.tsx:61` (component) shows the reason in an alert beside the heart
    - `tests/unit/components/DailyMessage.favoriteError.test.tsx:68`: A reason held by the store is shown beside the heart, here the offline sentence put in by the test
- **Gaps:**
  - Missing: A real offline tap produces exactly "You are offline. Favorites need a connection to save."
  - Missing: Any other failure shows its reason beside the buttons
  - Missing: The failure message stays until the message changes
- **Considered and rejected:**
  - `tests/unit/stores/loaderIdentityGuards.messages.test.ts:378` swallows a service rejection and does not write the favorite: It makes a favourite fail for a reason other than offline, but only checks nothing was written and the error was logged; it never checks the reason is shown.
- **Recommendation:** (e2e) Given Home online with today's message not a favourite, when the device goes offline and the heart is tapped, then "You are offline. Favorites need a connection to save." shows beside the buttons, the heart still reads "Add to favorites" and no request is sent; and given the server rejects a favourite for another reason, then that reason shows there and goes once the message changes.

---

#### HOME-05 (P2): While the message is not ready Home shows "Loading your daily message...". After 10 seconds, or on a start-up error, it shows "Failed to load message" (or the error) with a Retry button that runs start-up again.

- **Coverage:** NONE ❌
- **Priority basis:** inferred
- **Why:** No test renders the daily message without a message ready, so the loading text, the 10-second failure, the error text and the Retry button are all unchecked.
- **Stated behaviours:**
  - ❌ While the message is not ready Home shows "Loading your daily message..."
  - ❌ After 10 seconds it shows "Failed to load message" with a Retry button
  - ❌ On a start-up error it shows the error with a Retry button
  - ❌ Retry runs start-up again
- **Tests:** none
- **Gaps:**
  - Missing: While the message is not ready Home shows "Loading your daily message..."
  - Missing: After 10 seconds it shows "Failed to load message" with a Retry button
  - Missing: On a start-up error it shows the error with a Retry button
  - Missing: Retry runs start-up again
- **Recommendation:** (component) Given the daily message card with no message ready, when it is shown, then "Loading your daily message..." appears; when 10 seconds pass, then "Failed to load message" and a Retry button appear; given a start-up error, then that error text shows instead; and when Retry is tapped, then start-up runs again.

---

#### HOME-06 (P1): The message, the account's custom messages and its favourite marks show from the copy saved on the device, with no connection needed. The server's answer replaces that copy only when the read succeeds.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A browser test shows the message, the favourite mark and the custom message with the server blocked and then offline, and store tests show the copy is replaced only by a successful read.
- **Stated behaviours:**
  - ✅ The daily message shows when the server cannot be reached
  - ✅ Favourite marks show from the copy saved on the device, with no connection
  - ✅ The account's custom messages show from the saved copy, with no connection
  - ✅ A successful server read replaces the saved copy
  - ✅ A failed server read leaves the saved copy as it was
- **Tests:**
  - `tests/e2e/offline/account-data-offline-copy.spec.ts:195` (e2e) [P1] a favorite and a custom message from one online session are shown when the server cannot be reached
    - `tests/e2e/offline/account-data-offline-copy.spec.ts:253`: Home shows the daily message with the server reads blocked
    - `tests/e2e/offline/account-data-offline-copy.spec.ts:257`: The heart still shows the favourite, from the saved copy
    - `tests/e2e/offline/account-data-offline-copy.spec.ts:275`: The custom message is listed with its server read blocked
    - `tests/e2e/offline/account-data-offline-copy.spec.ts:277`: It is still listed with the device offline
  - `tests/e2e/offline/account-data-offline-copy.spec.ts:138` (e2e) [P1] a favorite added on the server while offline appears after reconnect
    - `tests/e2e/offline/account-data-offline-copy.spec.ts:186`: While offline the screen keeps what the saved copy holds
    - `tests/e2e/offline/account-data-offline-copy.spec.ts:192`: After reconnecting, the successful read brings the new favourite in
  - `tests/unit/stores/accountDataSlices.test.ts:236` (unit) offline start: shows the saved custom messages and favorites without asking the server
    - `tests/unit/stores/accountDataSlices.test.ts:248`: The server is not asked
    - `tests/unit/stores/accountDataSlices.test.ts:250`: The saved custom message and its favourite mark are shown
    - `tests/unit/stores/accountDataSlices.test.ts:251`: The saved favourite mark on a built-in message is shown
  - `tests/unit/stores/accountDataSlices.test.ts:223` (unit) keeps the copy when the server read fails
    - `tests/unit/stores/accountDataSlices.test.ts:232`: The saved copy is unchanged after a failed read
    - `tests/unit/stores/accountDataSlices.test.ts:233`: Its message is still shown
  - `tests/unit/stores/accountDataSlices.test.ts:196` (unit) replaces the owner’s copy with the server’s rows and favorites, and nobody else’s
    - `tests/unit/stores/accountDataSlices.test.ts:202`: The saved custom messages become the server's
    - `tests/unit/stores/accountDataSlices.test.ts:206`: The saved favourites become the server's

---

#### HOME-07 (P0): On sign-out the account's custom messages and favourite marks leave Home (a custom message on screen is removed), its saved copy is deleted from the device, and the next account gets its own.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Browser tests show the saved copy deleted at sign-out and the next account seeing none of it, and store tests show the custom messages, the on-screen custom message and the favourite marks cleared. Lowered from FULL by the independent check: No component or browser test renders Home after sign-out and the next sign-in and checks the custom message is not shown; only the store value behind it is checked (tests/unit/stores/signOutClearsAccountState.test.ts:517).
- **Stated behaviours:**
  - ✅ On sign-out the account's custom messages leave the app's message pool
  - ❌ A custom message on screen is removed
  - ✅ Its favourite marks leave Home
  - ✅ The account's saved copy is deleted from the device
  - ✅ The next account gets its own messages and favourites
- **Tests:**
  - `tests/unit/stores/signOutClearsAccountState.test.ts:496` (unit) %s strips custom messages from the rotation pool but keeps the shared daily ones
    - `tests/unit/stores/signOutClearsAccountState.test.ts:505`: The custom message list is emptied
    - `tests/unit/stores/signOutClearsAccountState.test.ts:512`: Only the shared built-in message is left in the pool
    - `tests/unit/stores/signOutClearsAccountState.test.ts:517`: The custom message that was on screen is cleared
  - `tests/e2e/auth/logout.spec.ts:436` (e2e) [P1] deletes the outgoing account's saved anniversaries, custom messages and favorites from the device
    - `tests/e2e/auth/logout.spec.ts:494`: After sign-out the device holds no saved copy, custom message or favourite for that account
    - `tests/e2e/auth/logout.spec.ts:498`: Nothing of it is left in browser storage
  - `tests/e2e/account-data/account-data.spec.ts:182` (e2e) [P1] favorites stay separate across A/B/A: B sees none of A's, and B's changes leave A's alone
    - `tests/e2e/account-data/account-data.spec.ts:197`: The next account's server read holds none of the first account's favourites
    - `tests/e2e/account-data/account-data.spec.ts:210`: The next account sees the heart unfilled
    - `tests/e2e/account-data/account-data.spec.ts:211`: It holds no favourite marks
    - `tests/e2e/account-data/account-data.spec.ts:219`: The first account's saved copy is gone from the device
    - `tests/e2e/account-data/account-data.spec.ts:238`: The first account gets its own favourite back when it signs in again
  - `tests/unit/stores/accountDataSlices.test.ts:521` (unit) sign-out: the next account sees none of the outgoing account’s rows or favorites
    - `tests/unit/stores/accountDataSlices.test.ts:540`: The next account has no custom messages in its pool
    - `tests/unit/stores/accountDataSlices.test.ts:541`: The built-in message is no longer marked a favourite
    - `tests/unit/stores/accountDataSlices.test.ts:542`: No favourite marks are held
    - `tests/unit/stores/accountDataSlices.test.ts:543`: The custom message list is empty
  - `tests/unit/stores/signOutClearsAccountState.test.ts:931` (unit) deletes the outgoing account's local copies (custom messages and favorites included), cached images and synced moods, and nothing else
    - `tests/unit/stores/signOutClearsAccountState.test.ts:938`: Only the outgoing account's saved data is deleted
- **Gaps:**
  - Missing: No component or browser test renders Home after sign-out and the next sign-in and checks the custom message is not shown; only the store value behind it is checked (tests/unit/stores/signOutClearsAccountState.test.ts:517).

---

#### HOME-08 (P1): The "Together for" card counts up live, every second, from the couple's start date and time (years, days, then hours, minutes and seconds). A linked couple with no start date sees "Not set yet / Set your start date in Settings"; with no partner, or nothing known yet, the card is absent. A tap opens the Together since page.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The count from the start date and time, the Settings hint, the two absent cases and the tap are all tested. No test lets a second pass and checks the Together count moves, and none checks the words "Not set yet" on this card.
- **Stated behaviours:**
  - ✅ The card counts from the couple's start date and time, as years, days, then hours, minutes and seconds
  - ❌ The count moves on every second
  - ✅ A linked couple with no start date sees "Set your start date in Settings"
  - ❌ That card's value reads "Not set yet"
  - ✅ With no partner the card is absent
  - ✅ With nothing known yet the card is absent
  - ✅ A tap opens the Together since page
- **Tests:**
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:131` (component) reads years and days with a padded h/m/s remainder for Together
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:146`: The card is labelled "Together for"
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:147`: It reads "1 year 2 days" from the start date
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:148`: It reads "03h 05m 07s", counted from the start time
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:270` (component) shows the Settings placeholder for a linked couple with no start date yet
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:279`: The card reads "Set your start date in Settings"
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:280`: No clock is shown
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:283` (component) is hidden with no partner
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:288`: No card with no partner
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:291` (component) is hidden while nothing is known yet (no saved copy, no server answer)
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:296`: No card while nothing is known
  - `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:90` (component) opens Together since from the counter
    - `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:103`: A tap opens the Together since page, marked as opened from Home
  - `tests/e2e/home/home-date-entry-points.spec.ts:204` (e2e) [P1] should open Together since from its card and return to Home by the browser back
    - `tests/e2e/home/home-date-entry-points.spec.ts:215`: The tap lands on the Together since address
    - `tests/e2e/home/home-date-entry-points.spec.ts:216`: Its page heading is shown
- **Gaps:**
  - Missing: The count moves on every second
  - Missing: That card's value reads "Not set yet"
- **Recommendation:** (component) Given a linked couple with a start date and a controlled clock, when one second passes, then the Together card's clock reads one second more; and given a linked couple with no start date, then the card's value reads "Not set yet".

---

#### HOME-09 (P2): Birthday cards show "{name} turns {age}" (or "You turn {age}") with the days left and a live clock to midnight, and "Happy Birthday!" highlighted on the day. An unset birthday reads "Not set yet" (yours adds "Set it in Settings"); your card is alone and full width with no partner; a tap opens that birthday's page.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests cover every stated label, the countdown and its ticking clock, the day itself, the unset states, the no-partner layout and the tap. A browser test (tests/e2e/settings/birthdays-wedding.spec.ts:451) also watches the clock change.
- **Stated behaviours:**
  - ✅ A birthday card reads "{name} turns {age}"
  - ✅ Your card reads "You turn {age}" when you have no chosen name
  - ✅ The card shows the days left and a clock that counts down to midnight
  - ✅ On the day it reads "Happy Birthday!" and is highlighted
  - ✅ An unset birthday reads "Not set yet", and yours adds "Set it in Settings"
  - ✅ With no partner your card is alone and full width
  - ✅ A tap opens that birthday's page
- **Tests:**
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:63` (component) highlights the tile and reads "Happy Birthday!" on a birthday
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:74`: The card reads "Pat turns 26"
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:75`: On the day it reads "Happy Birthday!"
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:76`: The card is highlighted
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:179` (component) ticks the clock every second and rolls into "Happy Birthday!" at midnight
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:186`: The days left are shown
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:187`: The clock shows the time to midnight
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:192`: One second later the clock reads one second less
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:197`: At midnight it reads "Happy Birthday!"
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:301` (component) labels your card "You turn N" when you have not chosen a name
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:306`: Your card reads "You turn 27"
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:334` (component) keeps an unset card in place with "Not set yet" and the Settings hint
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:347`: An unset birthday reads "Not set yet"
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:349`: Your own card adds "Set it in Settings"
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:456` (component) unlinked: your card only, full width, and no partner or wedding card
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:465`: The birthday row is one column wide
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:466`: Your card is shown
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:467`: There is no partner card
  - `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:122` (component) opens your birthday, the partner's birthday and the wedding from their cards
    - `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:136`: Your card opens your birthday page
    - `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:140`: The partner's card opens the partner's birthday page

---

#### HOME-10 (P2): The Wedding card shows only for a linked couple: "Date TBD" until a date is set, then the days left and a live clock, and "Today!" on the day. Once the wedding date has passed the card disappears from Home.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests cover the linked-only rule, "Date TBD" and the countdown on the Wedding card itself. "Today!", the ticking clock and the disappearance are proven on the shared countdown card that the Wedding card is drawn with (lines 201 and 129 use other labels), not on a card labelled Wedding.
- **Stated behaviours:**
  - ✅ The Wedding card shows only for a linked couple
  - ✅ It reads "Date TBD" until a date is set
  - ✅ With a date it shows the days left and a live clock
  - ✅ On the day it reads "Today!"
  - ✅ Once the date has passed the card disappears
- **Tests:**
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:418` (component) linked: counts down to the wedding date
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:422`: A linked couple with a wedding date sees the Wedding card with the days left
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:438` (component) linked with no wedding date: "Date TBD"; unset birthdays stay in place
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:453`: With no date the Wedding card reads "Date TBD"
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:456` (component) unlinked: your card only, full width, and no partner or wedding card
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:468`: With no partner there is no Wedding card
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:201` (component) shows the live clock on an upcoming event
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:206`: The card shows the days left
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:207`: It shows a clock
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:212`: The clock counts down as seconds pass
  - `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx:129` (component) retires a card on its own interval when local midnight passes
    - `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx:139`: On its day the card reads "Today!"
    - `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx:147`: After the next midnight the card is gone
  - `tests/e2e/home/home-kit.spec.ts:158` (e2e) [P1] should show the dateless wedding as Date TBD in muted in ${colorScheme}
    - `tests/e2e/home/home-kit.spec.ts:168`: On Home the Wedding card with no date reads "Date TBD"

---

#### HOME-11 (P1): "Upcoming" lists events and anniversaries together, soonest first, two per row, at most 6 cards, with nothing to say more exist. Events show only if dated today or later; an anniversary always shows at its next yearly date; on the same day an event comes before an anniversary.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The merged order, the six-card limit, the today-or-later rule for events, anniversaries at their next date and the same-day tie are tested. No test measures that cards sit two per row, and none checks that no "more" hint appears (the six-card test only checks the seventh card and its text are absent).
- **Stated behaviours:**
  - ✅ Events and anniversaries are listed together under Upcoming, soonest first
  - ❌ Cards are laid out two per row
  - ✅ At most 6 cards show, the soonest ones
  - ❌ Nothing on screen says more dates exist
  - ✅ An event shows only if dated today or later
  - ✅ An anniversary from a past year shows at its next yearly date
  - ✅ On the same day an event comes before an anniversary
- **Tests:**
  - `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx:360` (unit) lists events and anniversaries together, soonest first, an event first on the same day
    - `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx:368`: Events and anniversaries are merged soonest first, a past event is dropped, and on a shared day the event comes first
    - `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx:374`: All four upcoming dates are counted
  - `tests/e2e/home/events.spec.ts:380` (e2e) [P0] caps the events column at six cards, keeping the soonest
    - `tests/e2e/home/events.spec.ts:429`: With seven upcoming events, exactly the six soonest show, in date order
    - `tests/e2e/home/events.spec.ts:441`: The seventh is shown nowhere
  - `tests/e2e/home/events.spec.ts:170` (e2e) [P0] a past event renders nowhere on Home, and "Event passed" never appears
    - `tests/e2e/home/events.spec.ts:186`: The future event shows
    - `tests/e2e/home/events.spec.ts:189`: The past event has no card
  - `tests/e2e/home/events.spec.ts:341` (e2e) [P0] renders an event dated today, with a null description
    - `tests/e2e/home/events.spec.ts:370`: An event dated today has a card
    - `tests/e2e/home/events.spec.ts:372`: It reads "Today!"
  - `tests/unit/App.eventsSession.test.tsx:849` (component) shows an anniversary in Upcoming instead of the empty placeholder, and not below the daily message
    - `tests/unit/App.eventsSession.test.tsx:862`: An anniversary dated 2024 has a card on Home
    - `tests/unit/App.eventsSession.test.tsx:863`: The empty line is not shown
    - `tests/unit/App.eventsSession.test.tsx:865`: The card sits under the Upcoming heading
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:227` (component) shows a plain calendar tile, a day count and a live clock for an upcoming anniversary
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:235`: An anniversary dated 2024 counts down to its next yearly date, 3 days away
- **Gaps:**
  - Missing: Cards are laid out two per row
  - Missing: Nothing on screen says more dates exist
- **Recommendation:** (e2e) Given three upcoming dates on Home at phone width, when Home is shown, then the first two cards share a row and the third starts the next row; and given seven upcoming dates, then six cards show and nothing on the page says more exist.

---

#### HOME-12 (P2): An event card shows its icon, name, note, days left and live clock, reads "Today!" highlighted on the day, and removes itself at the next local midnight so the next date takes its place without a reload. An anniversary card does the same but never retires, and on its day plays a 3-second sparkle animation once.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Everything stated about event cards is tested, including the midnight hand-over in a browser, and the anniversary card's countdown and "Today!". No test shows the sparkle animation playing for 3 seconds once, and none takes an anniversary card past its day to show it stays and counts to next year.
- **Stated behaviours:**
  - ✅ An event card shows its icon, name, note and days left
  - ✅ An event card shows a live clock
  - ✅ On the day an event card reads "Today!" and is highlighted
  - ✅ An event card removes itself at the next local midnight and the next date takes its place with no reload
  - ✅ An anniversary card shows its name, days left and live clock, and "Today!" highlighted on its day
  - ❌ An anniversary card never retires: after its day it counts to next year
  - ❌ On its day an anniversary card plays a 3-second sparkle animation once
- **Tests:**
  - `tests/e2e/home/events.spec.ts:117` (e2e) [P0] shows own and partner future events soonest first, each with its own icon
    - `tests/e2e/home/events.spec.ts:136`: The card shows the event name
    - `tests/e2e/home/events.spec.ts:137`: It shows the note
    - `tests/e2e/home/events.spec.ts:144`: It shows the days left
    - `tests/e2e/home/events.spec.ts:157`: It shows the icon stored for the event
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:201` (component) shows the live clock on an upcoming event
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:207`: An event card shows a clock
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:212`: The clock counts down as seconds pass
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:98` (component) highlights the tile and reads "Today!" for an event dated today
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:102`: An event dated today reads "Today!"
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:103`: Its card is highlighted
  - `tests/e2e/home/events-read-window.spec.ts:156` (e2e) [P1] hands the freed slot to the next event when local midnight passes
    - `tests/e2e/home/events-read-window.spec.ts:209`: After midnight the card dated today is gone, with no reload
    - `tests/e2e/home/events-read-window.spec.ts:210`: The seventh event, hidden before, now shows
    - `tests/e2e/home/events-read-window.spec.ts:213`: The six cards are the next six dates in order
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:245` (component) keeps counting seconds until midnight, then reads "Today!"
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:252`: An anniversary card shows the days left
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:253`: It shows a clock counting seconds
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:260`: At midnight it reads "Today!"
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:117` (component) highlights a celebrating anniversary with Sparkles and "Today!"
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:123`: The anniversary card shows its name
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:124`: On its day it reads "Today!"
    - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:126`: Its card is highlighted
- **Gaps:**
  - Missing: An anniversary card never retires: after its day it counts to next year
  - Missing: On its day an anniversary card plays a 3-second sparkle animation once
- **Considered and rejected:**
  - `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:117` highlights a celebrating anniversary with Sparkles and "Today!": For the sparkle animation only: it checks the card's sparkle icon and highlight, not that the animation plays for 3 seconds once. The only checks of the animation (lines 240 and 254) are that it is absent before the day.
- **Recommendation:** (component) Given an anniversary card just before its day on a controlled clock, when midnight passes, then the sparkle animation appears, is gone 3 seconds later and does not play again; and when the following midnight passes, then the card is still shown, counting down to next year's date.

---

#### HOME-13 (P1): The Upcoming area shows nothing until the first read settles, unless the saved copy is already known to hold no upcoming event. Then it shows "No upcoming events yet.", or "Unable to load events — check your connection, then come back to Home." only when the read failed and there is nothing to show; cards already on screen stay through a failed refresh or while offline.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Browser tests record every frame to prove the empty first frame, the saved-empty line, the error line and cards staying offline or after failed reads. The error line is checked by its test id and its opening words "Unable to load events"; the rest of the sentence is not asserted. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ With no saved copy the Upcoming area shows nothing until the first read settles
  - ✅ When the saved copy is known to hold no upcoming event, the empty line shows from the first frame
  - ✅ The empty line reads "No upcoming events yet."
  - ✅ The "Unable to load events" line shows only when the read failed and there is nothing to show
  - ❌ Cards already on screen stay through a failed refresh
  - ✅ Cards stay on screen while offline
  - ❌ The full sentence "Unable to load events — check your connection, then come back to Home." is never asserted: tests look only for "Unable to load events" (App.eventsSession.test.tsx:684, 843) or for the element.
- **Tests:**
  - `tests/e2e/home/events-empty-first-frame.spec.ts:323` (e2e) [P1] with no saved copy the slot stays empty until the first load answers
    - `tests/e2e/home/events-empty-first-frame.spec.ts:345`: No frame shows the empty line or the error line while the first read is held
    - `tests/e2e/home/events-empty-first-frame.spec.ts:354`: Once the read answers with nothing, the empty line shows
  - `tests/e2e/home/events-empty-first-frame.spec.ts:189` (e2e) [P0] ${way}
    - `tests/e2e/home/events-empty-first-frame.spec.ts:236`: With a saved empty copy the empty line shows while the read is held or the device is offline
    - `tests/e2e/home/events-empty-first-frame.spec.ts:244`: Every recorded frame of Home from the action onward shows it
    - `tests/e2e/home/events-empty-first-frame.spec.ts:252`: No error line shows
  - `tests/e2e/home/events-empty-first-frame.spec.ts:358` (e2e) [P1] with no saved copy and the read failing, the error line shows and the empty line never does
    - `tests/e2e/home/events-empty-first-frame.spec.ts:367`: The error line shows when the read fails with nothing saved
    - `tests/e2e/home/events-empty-first-frame.spec.ts:373`: The empty line never shows in any frame
  - `tests/e2e/home/events.spec.ts:531` (e2e) [P0] renders the load error and recovers on a later successful Home load
    - `tests/e2e/home/events.spec.ts:555`: A failed read with nothing to show gives the error line
    - `tests/e2e/home/events.spec.ts:556`: The empty line is not shown with it
    - `tests/e2e/home/events.spec.ts:578`: After a later successful read the empty line replaces it
  - `tests/unit/App.eventsSession.test.tsx:822` (component) shows the empty line while the first load is pending, and nothing when the copy is not empty
    - `tests/unit/App.eventsSession.test.tsx:828`: The line reads "No upcoming events yet." while the first read is pending and the copy is known empty
    - `tests/unit/App.eventsSession.test.tsx:829`: No error line shows
  - `tests/e2e/offline/events-offline-copy.spec.ts:69` (e2e) [P1] events loaded once online are listed offline on Home and on the Dates list
    - `tests/e2e/offline/events-offline-copy.spec.ts:104`: Offline, the card is still on Home (checked at lines 55 and 56)
    - `tests/e2e/offline/events-offline-copy.spec.ts:55`: The saved event card is visible on Home
    - `tests/e2e/offline/events-offline-copy.spec.ts:56`: No error line is shown
    - `tests/e2e/offline/events-offline-copy.spec.ts:118`: After a reload whose events reads all fail, the card still shows
    - `tests/e2e/offline/events-offline-copy.spec.ts:119`: No load error is held
- **Gaps:**
  - Missing: Cards already on screen stay through a failed refresh: The cited test never has a read fail while cards are on Home (the device is offline, so the saved list is shown without asking); only the decision function (EventCountdown.test.tsx:267) and the store keeping its rows (eventsSlice.test.ts:243) are tested, and no screen test shows cards surviving a failed refresh.
  - Missing: The full sentence "Unable to load events — check your connection, then come back to Home." is never asserted: tests look only for "Unable to load events" (App.eventsSession.test.tsx:684, 843) or for the element.

---

#### HOME-14 (P2): Home's "Add" button opens the New event form directly, and every date card opens that date's page. Pages opened this way keep Home lit in the dock and Back returns to Home.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Browser tests open the event, anniversary and Together cards and the Add button, and check Home stays lit and Back returns to Home; a component test covers the birthday and wedding cards opening their pages marked as from Home.
- **Stated behaviours:**
  - ✅ Home's Add button opens the New event form directly
  - ✅ An event card opens that event's page
  - ✅ An anniversary card opens that anniversary's page
  - ✅ The Together card opens the Together since page
  - ✅ The birthday and wedding cards open their pages
  - ✅ Pages opened this way keep Home lit in the dock
  - ✅ Back returns to Home
- **Tests:**
  - `tests/e2e/home/home-date-entry-points.spec.ts:84` (e2e) [P1] should open an event card on its page with Home lit, and return to Home by the back arrow
    - `tests/e2e/home/home-date-entry-points.spec.ts:107`: The card opens that event's page
    - `tests/e2e/home/home-date-entry-points.spec.ts:110`: Home is lit in the dock
    - `tests/e2e/home/home-date-entry-points.spec.ts:117`: The back arrow returns to Home
    - `tests/e2e/home/home-date-entry-points.spec.ts:119`: Home is still lit
  - `tests/e2e/home/home-date-entry-points.spec.ts:204` (e2e) [P1] should open Together since from its card and return to Home by the browser back
    - `tests/e2e/home/home-date-entry-points.spec.ts:215`: The card opens the Together since page
    - `tests/e2e/home/home-date-entry-points.spec.ts:217`: Home is lit
    - `tests/e2e/home/home-date-entry-points.spec.ts:223`: Browser back returns to Home
  - `tests/e2e/home/home-date-entry-points.spec.ts:228` (e2e) [P1] should open an anniversary card on its page
    - `tests/e2e/home/home-date-entry-points.spec.ts:256`: The card opens that anniversary's page
    - `tests/e2e/home/home-date-entry-points.spec.ts:258`: Home is lit
    - `tests/e2e/home/home-date-entry-points.spec.ts:264`: Back returns to Home
  - `tests/e2e/home/home-date-entry-points.spec.ts:268` (e2e) [P1] should open New event from Add with no Kind chooser, and show the added event on Home
    - `tests/e2e/home/home-date-entry-points.spec.ts:282`: Add lands on the New event address
    - `tests/e2e/home/home-date-entry-points.spec.ts:283`: The New event form is shown
    - `tests/e2e/home/home-date-entry-points.spec.ts:284`: No kind chooser is shown first
    - `tests/e2e/home/home-date-entry-points.spec.ts:285`: Home is lit
    - `tests/e2e/home/home-date-entry-points.spec.ts:291`: Cancel returns to Home
  - `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:122` (component) opens your birthday, the partner's birthday and the wedding from their cards
    - `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:136`: Your birthday card opens your birthday page, marked as from Home
    - `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:140`: The partner's card opens the partner's birthday page
    - `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:144`: The Wedding card opens the wedding page
  - `tests/e2e/home/home-kit.spec.ts:252` (e2e) [P1] should show Upcoming with an Add event button that opens the New event form
    - `tests/e2e/home/home-kit.spec.ts:266`: Add lands on the New event address
    - `tests/e2e/home/home-kit.spec.ts:267`: The form is shown

---

#### HOME-15 (P2): Events and anniversaries are re-read on every arrival at Home or the Dates list and whenever the connection changes. They are also re-read when the partner adds, edits or deletes one while both are online, when the app returns to the front (at most every 30 seconds), and after the live connection re-joins.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Arrival at Home, arrival at the Dates list, connection changes, return to the front and re-join are each tested (the events read on a connection change at Home is also asserted at tests/unit/App.eventsSession.test.tsx:700). The partner's change reaching the other device is tested only as two separate halves with stand-ins, never across two signed-in sessions.
- **Stated behaviours:**
  - ✅ Events and anniversaries are re-read on every arrival at Home
  - ✅ They are re-read on arrival at the Dates list
  - ✅ They are re-read whenever the connection changes
  - ❌ They are re-read when the partner adds, edits or deletes one while both are online
  - ✅ They are re-read when the app returns to the front, at most every 30 seconds
  - ✅ They are re-read after the live connection re-joins
- **Tests:**
  - `tests/e2e/home/events.spec.ts:453` (e2e) [P0] a background reload never blanks a card already on screen
    - `tests/e2e/home/events.spec.ts:502`: Leaving Home and coming back sends a new events read
  - `tests/unit/App.eventsSession.test.tsx:872` (component) asks on arrival, on every return to Home and on a connectivity change
    - `tests/unit/App.eventsSession.test.tsx:878`: Anniversaries are asked for on arrival at Home
    - `tests/unit/App.eventsSession.test.tsx:882`: They are asked for again on a return to Home
    - `tests/unit/App.eventsSession.test.tsx:888`: They are asked for again when the connection changes
  - `src/components/Settings/__tests__/Settings.dates.test.tsx:544` (component) asks for the anniversaries when the page opens and on each connectivity change
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:549`: Anniversaries are asked for when the Dates list opens
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:554`: Asked again on going offline
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:559`: Asked again on coming back online
  - `tests/e2e/home/home-date-entry-points.spec.ts:342` (e2e) [P1] should not light Home for a date page opened from the Dates list
    - `tests/e2e/home/home-date-entry-points.spec.ts:358`: Opening the Dates list waits for a successful events read (the check itself is in the shared helper, tests/support/helpers/settings-screen.ts:76)
  - `src/hooks/__tests__/useDatesChangedListener.test.ts:118` (unit) re-reads both lists when the app comes back to the front, at most every 30 seconds
    - `src/hooks/__tests__/useDatesChangedListener.test.ts:124`: Coming back to the front re-reads events
    - `src/hooks/__tests__/useDatesChangedListener.test.ts:125`: and anniversaries
    - `src/hooks/__tests__/useDatesChangedListener.test.ts:129`: 10 seconds later it does not re-read
    - `src/hooks/__tests__/useDatesChangedListener.test.ts:133`: 31 seconds later it re-reads again
  - `src/hooks/__tests__/useDatesChangedListener.test.ts:157` (unit) re-reads on a Realtime re-join, not on the first join
    - `src/hooks/__tests__/useDatesChangedListener.test.ts:163`: The first join does not re-read
    - `src/hooks/__tests__/useDatesChangedListener.test.ts:167`: A re-join after a drop re-reads events
    - `src/hooks/__tests__/useDatesChangedListener.test.ts:168`: and anniversaries
- **Gaps:**
  - Missing: They are re-read when the partner adds, edits or deletes one while both are online
- **Considered and rejected:**
  - `src/hooks/__tests__/useDatesChangedListener.test.ts:50` re-reads the events and the anniversaries when the partner changes a date: Proves only the listening half against a stand-in channel: the partner's change is a hand-called function, so nothing shows a real change on one device reaching the other.
  - `tests/unit/stores/eventsSlice.writes.test.ts:350` tells the partner after an add, an edit and a delete, and not after a failure: Proves only the sending half, with the announcement itself replaced by a spy; no message is actually sent or received.
- **Recommendation:** (e2e) Given both partners signed in and online, one of them on Home, when the other adds, then edits, then deletes an event from the Dates list, then the first device's Upcoming list shows each change without a reload.

---

#### HOME-16 (P1): Settings > Dates lists every date in groups: Together (Together since, Wedding), Birthdays (You, then the partner by name), Events (upcoming, soonest first), Anniversaries, and Past (past events, newest first). An empty group is not shown; dates read "Sat 14 Nov" this year, "3 Feb 2022" in another year, "4 Apr" for yearly dates and "Not set" when unset. Events are read 50 upcoming and 50 past at a time, with a "Load more" row while more exist, whose failure keeps the rows and shows its reason.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests assert every group, order, date form, the hidden empty groups and the failed Load more; a browser test against the real stack proves the 50-row page and Load more; a unit test pins 50 per side.
- **Stated behaviours:**
  - ✅ Groups show in the order Together, Birthdays, Events, Anniversaries, Past
  - ✅ Together holds Together since and Wedding with their dates
  - ✅ Birthdays holds You, then the partner by name
  - ✅ Events lists upcoming events soonest first
  - ✅ Anniversaries are listed in their own group
  - ✅ Past lists past events newest first
  - ✅ A group with no rows is not shown
  - ✅ A date this year reads like "Sat 14 Nov"
  - ✅ A date in another year reads like "3 Feb 2022"
  - ✅ A yearly date reads like "4 Apr"
  - ✅ An unset date reads "Not set"
  - ✅ Events are read 50 upcoming and 50 past at a time
  - ✅ A "Load more" row shows while more exist and appends the next rows
  - ✅ A failed Load more keeps the rows and shows its reason
- **Tests:**
  - `src/components/Settings/__tests__/Settings.dates.test.tsx:269` (component) shows Together, Birthdays, Events, Anniversaries and Past in that order
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:272`: the five group headings in order
  - `src/components/Settings/__tests__/Settings.dates.test.tsx:333` (component) lists past events newest first, with the year shown for another year
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:337`: past rows newest first
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:341`: another year reads "3 Feb 2022"
  - `src/components/Settings/__tests__/Settings.dates.test.tsx:489` (component) hides Events, Anniversaries and Past, with their labels, when they have no rows
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:495`: only Together and Birthdays headings remain
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:498`: no Past group in the page
  - `src/components/Settings/__tests__/Settings.dates.test.tsx:786` (component) keeps the rows and shows the failure in the Error box above the first group
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:794`: the failure reason is shown
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:796`: the loaded row is still listed
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:797`: Load more can be tapped again
  - `tests/e2e/settings/dates-list.spec.ts:164` (e2e) [P1] should append older past events on Load more without leaving the Dates list
    - `tests/e2e/settings/dates-list.spec.ts:200`: the 51st past event is not in the first read
    - `tests/e2e/settings/dates-list.spec.ts:201`: Load more shows while more exist
    - `tests/e2e/settings/dates-list.spec.ts:209`: the older event is appended after Load more
    - `tests/e2e/settings/dates-list.spec.ts:213`: Load more goes once nothing more exists
  - `tests/unit/services/eventsService.test.ts:140` (unit) returns truthful raw continuation for %i rows in each window
    - `tests/unit/services/eventsService.test.ts:147`: at most 50 rows are returned per side
    - `tests/unit/services/eventsService.test.ts:148`: more-upcoming flag only past 50 rows
    - `tests/unit/services/eventsService.test.ts:153`: each side asks for 50 rows plus one look-ahead row

---

#### HOME-17 (P2): With no partner linked, the Together group and the partner's birthday row are absent. Once the server confirms there is no partner, only the person's own events and anniversaries are listed, and the Together since, Wedding and partner-birthday pages go back to the Dates list.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests assert the missing group and row, the own-only lists and all three page fall-backs; browser tests repeat the list and the Together since fall-back.
- **Stated behaviours:**
  - ✅ With no partner linked the Together group is absent
  - ✅ With no partner linked the partner's birthday row is absent
  - ✅ Once the server confirms no partner, only the person's own events are listed
  - ✅ Once the server confirms no partner, only the person's own anniversaries are listed
  - ✅ The partner's dates stay listed while the no-partner answer is unconfirmed
  - ✅ The Together since page goes back to the Dates list
  - ✅ The Wedding page goes back to the Dates list
  - ✅ The partner's birthday page goes back to the Dates list
- **Tests:**
  - `src/components/Settings/__tests__/Settings.dates.test.tsx:431` (component) has no Together group, no partner birthday and only own events (%s)
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:437`: no Together group
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:438`: no partner birthday row
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:442`: the partner's event is not listed
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:444`: the own anniversary is listed
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:446`: the partner's anniversary is not listed
  - `src/components/Settings/__tests__/Settings.dates.test.tsx:449` (component) keeps the partner events while the unlinked answer is unconfirmed
    - `src/components/Settings/__tests__/Settings.dates.test.tsx:462`: the partner's event stays until the answer is confirmed
  - `tests/e2e/settings/dates-list.spec.ts:132` (e2e) [P1] should show no Together group, no partner birthday and only own events when the server says unlinked
    - `tests/e2e/settings/dates-list.spec.ts:158`: no Together group
    - `tests/e2e/settings/dates-list.spec.ts:160`: no partner birthday row
    - `tests/e2e/settings/dates-list.spec.ts:161`: the partner's event is not listed
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:293` (component) falls back to the Dates list when the couple is unlinked
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:297`: Together since shows the Dates list instead
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:298`: the address becomes /settings/dates
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:545` (component) falls back to the Dates list when the couple is unlinked
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:549`: Wedding shows the Dates list instead
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:835` (component) falls back to the Dates list when the partner is confirmed absent
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:839`: the partner's birthday page shows the Dates list instead

---

#### HOME-18 (P1): The "+" button on Dates asks Event or Anniversary (or Cancel), then opens a form with Cancel and Add. An event needs a name (1 to 100 characters) and a real date, and may have a note (up to 500 characters) and an icon (Calendar, Ring or Plane; Calendar by default). An anniversary needs a name and a real date, with an optional note and no length limits; a successful Add returns to where the form was opened and does not open the new date.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Every rule of the chooser, the event form and the return after Add is asserted in component and browser tests; the one unproven statement is that the New anniversary form accepts any length.
- **Stated behaviours:**
  - ✅ The "+" button asks Event, Anniversary or Cancel
  - ✅ Choosing a kind opens a form with Cancel and Add
  - ✅ An event needs a name of 1 to 100 characters
  - ✅ An event needs a real date
  - ✅ An event may have a note of up to 500 characters
  - ✅ An event has an icon, Calendar, Ring or Plane, Calendar by default
  - ✅ An anniversary needs a name and a real date
  - ✅ An anniversary note is optional
  - ❌ The New anniversary form has no length limits on name or note
  - ✅ A successful Add returns to where the form was opened and does not open the new date
- **Tests:**
  - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:235` (component) opens from the + button as an unnamed-by-title dialog with Event, Anniversary and Cancel
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:242`: Event choice
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:243`: Anniversary choice
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:246`: Cancel choice
  - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:365` (component) counts the Name and Note in code points, trimmed, at 100 and 500
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:371`: 100-character name allowed
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:373`: 101-character name refused
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:381`: 500-character note allowed
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:383`: 501-character note refused
  - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:310` (component) opens with Name focused, an empty Date and Note, Calendar selected and Add disabled
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:317`: Cancel in the bar
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:319`: Add in the bar
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:337`: icons are Calendar, Ring, Plane
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:338`: Calendar is selected first
  - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:578` (component) enables Add for a trimmed Name and a valid Date
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:583`: blank anniversary name keeps Add off
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:585`: missing date keeps Add off
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:587`: name and date enable Add
  - `tests/e2e/settings/new-date-forms.spec.ts:55` (e2e) [P1] should add an anniversary from the Dates list and show it on the list and on Home
    - `tests/e2e/settings/new-date-forms.spec.ts:85`: the anniversary is created on the server
    - `tests/e2e/settings/new-date-forms.spec.ts:89`: back on the Dates list
    - `tests/e2e/settings/new-date-forms.spec.ts:90`: the new anniversary's page is not opened
    - `tests/e2e/settings/new-date-forms.spec.ts:103`: the server row holds the name, date and note
  - `tests/e2e/home/home-date-entry-points.spec.ts:268` (e2e) [P1] should open New event from Add with no Kind chooser, and show the added event on Home
    - `tests/e2e/home/home-date-entry-points.spec.ts:301`: the event is created on the server
    - `tests/e2e/home/home-date-entry-points.spec.ts:304`: Add returns to Home, where the form was opened
    - `tests/e2e/home/home-date-entry-points.spec.ts:305`: the new card shows on Home
- **Gaps:**
  - Missing: No test types a long name or note into the New anniversary form, so nothing proves that form has no length limits (only the edit page for an existing anniversary name is tested with 300 characters).
- **Recommendation:** (component) Given the New anniversary form with a valid date, when a 300-character name and a 600-character note are typed, then Add is enabled and the write is sent with both whole values.

---

#### HOME-19 (P1): Add is refused offline before anything is sent ("You are offline. Events need a connection to save.", or "Anniversaries"), keeping what was typed. A failure shows its reason, keeps the fields and lets you try again, and a second tap while saving is ignored. An event whose save got an unreadable answer locks Add for that form so it cannot be created twice; retrying an anniversary never creates a second one.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests cover the offline refusal, the kept fields, the retry, the ignored second tap and the locked Add; a browser test shows the exact offline sentence; a unit test and a database test show a retried anniversary stays one row.
- **Stated behaviours:**
  - ✅ Offline, adding an event is refused before anything is sent with "You are offline. Events need a connection to save."
  - ✅ Offline, adding an anniversary is refused before anything is sent with the "Anniversaries" message
  - ✅ An offline refusal keeps what was typed
  - ✅ A failed Add shows its reason, keeps the fields and can be tried again
  - ✅ A second tap while saving is ignored
  - ✅ An event save that got an unreadable answer locks Add for that form
  - ✅ Retrying an anniversary never creates a second one
- **Tests:**
  - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:445` (component) refuses offline before any request, keeping every field
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:454`: no write is sent offline
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:455`: the Events offline message is shown
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:457`: the typed name is kept
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:467`: the same Add goes through once back online
  - `tests/e2e/settings/events-write-failures.spec.ts:289` (e2e) [P3] DE.5-E2E-003 an offline add surfaces the offline message in the form and keeps its fields
    - `tests/e2e/settings/events-write-failures.spec.ts:319`: the exact offline sentence is shown
    - `tests/e2e/settings/events-write-failures.spec.ts:324`: the typed name is kept
    - `tests/e2e/settings/events-write-failures.spec.ts:335`: no event was added
  - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:640` (component) refuses offline before any request, keeping every field
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:648`: no anniversary write is sent offline
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:649`: the Anniversaries offline message is shown
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:652`: the typed name is kept
  - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:508` (component) latches Add disabled after an invalid-response, with the message shown
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:520`: the reason is shown
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:523`: Add is locked
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:526`: editing a field does not unlock it
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:528`: no second write is sent
  - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:424` (component) disables Add and the fields while the write runs, and sends one write for a double tap
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:438`: two taps and a submit send one write
  - `tests/unit/services/accountDataCreateRetry.test.ts:127` (unit) a lost response followed by a retry with the same key stores exactly one row
    - `tests/unit/services/accountDataCreateRetry.test.ts:131`: the first attempt stored a row though its answer was lost
    - `tests/unit/services/accountDataCreateRetry.test.ts:137`: the retry leaves exactly one row
    - `tests/unit/services/accountDataCreateRetry.test.ts:138`: the retry resolves to the stored row

---

#### HOME-20 (P1): An event's page lists Name, Date, Note and Icon; an anniversary's lists Name, Date and Note. Each row opens a one-field page whose Save is enabled only when the value changed and is valid (event name 1 to 100, event note up to 500, anniversary name not empty, a real date). A save returns one level; offline it is refused with a message; a failure keeps what was typed; leaving without Save discards the edit.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Component and browser tests cover the rows, each limit, the save, the offline refusal and the failed save. Two points rest on shared code: the discard is asserted on the Profile name page, which is the same one-field page component, and "a real date" is asserted in the unit test of the date parser both date pages use. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ An event's page lists Name, Date, Note and Icon
  - ✅ An anniversary's page lists Name, Date and Note, with no Icon
  - ✅ Each row opens a one-field page
  - ✅ Save is off until the value changed
  - ✅ An event name must be 1 to 100 characters
  - ✅ An event note may be up to 500 characters
  - ✅ An anniversary name must not be empty
  - ❌ A date field must hold a real date
  - ✅ A save returns one level and the new value shows
  - ✅ Offline, Save is refused with a message
  - ✅ A failed save keeps what was typed
  - ✅ Leaving without Save discards the edit
- **Tests:**
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:653` (component) starts on the saved name and enables Save only for a changed, valid name of 1 to 100 code points
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:662`: Save is off on the saved name
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:665`: an empty name keeps Save off
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:671`: 100 characters allowed
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:673`: 101 characters refused
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:678`: a changed valid name enables Save
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:777` (component) allows an empty note, saved as null, and at most 500 code points
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:788`: 501 characters refused
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:790`: 500 characters allowed
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:796`: an empty note is saved
  - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:484` (component) starts on the saved name and enables Save only for a changed, non-empty name
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:491`: Save is off on the saved name
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:494`: an empty name keeps Save off
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:502`: a long name is allowed
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:703` (component) refuses offline before any request, keeping the typed value
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:713`: the offline message is shown
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:714`: no write is sent
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:715`: the typed value is kept
  - `tests/e2e/settings/event-pages.spec.ts:44` (e2e) [P1] should edit each field of an own event, then delete it after a Cancel
    - `tests/e2e/settings/event-pages.spec.ts:71`: the Name row
    - `tests/e2e/settings/event-pages.spec.ts:73`: the Icon row
    - `tests/e2e/settings/event-pages.spec.ts:84`: a save returns to the event page
    - `tests/e2e/settings/event-pages.spec.ts:87`: the server holds the new name
    - `tests/e2e/settings/event-pages.spec.ts:100`: the server holds the new date
    - `tests/e2e/settings/event-pages.spec.ts:118`: the server holds the new icon
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:644` (component) discards the edit without a write, and a reopened page shows the stored name
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:653`: the row still shows the stored value after leaving
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:654`: nothing was written
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:657`: the reopened field holds the stored value
- **Gaps:**
  - Missing: A date field must hold a real date: The cited lines test only the date parser; no test puts an empty or impossible date into the event or anniversary Date page and checks that Save stays off (the Date page tests only try valid dates).

---

#### HOME-21 (P1): "Delete event" and "Delete anniversary" ask "Delete this event?" (or "anniversary") first. Offline they are refused before the question, and again on confirm, with "… need a connection to delete." A successful delete returns to the Dates list, a failure shows its reason, and a date the partner already deleted counts as deleted.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The question, both offline refusals, the return to the list and the failure reason are asserted for events and anniversaries. The already-deleted case is asserted for events only.
- **Stated behaviours:**
  - ✅ "Delete event" asks "Delete this event?" first
  - ✅ "Delete anniversary" asks "Delete this anniversary?" first
  - ✅ Offline, the delete is refused before the question with "… need a connection to delete."
  - ✅ Offline at confirm, the delete is refused again
  - ✅ A successful delete returns to the Dates list
  - ✅ A failed delete shows its reason
  - ✅ An event the partner already deleted counts as deleted
  - ❌ An anniversary the partner already deleted counts as deleted
- **Tests:**
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:856` (component) asks first, with Cancel focused, and Cancel closes it with no request
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:863`: the question "Delete this event?"
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:870`: Cancel sends no delete
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:939` (component) refuses offline without opening the dialog or sending a request
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:946`: no question is shown offline
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:947`: the offline delete message is shown
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:948`: no delete is sent
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:951` (component) closes the dialog and refuses when the connection drops before Delete is confirmed
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:960`: the offline delete message at confirm
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:961`: no delete is sent
  - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:742` (component) refuses offline without opening the dialog or sending a request
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:749`: no question is shown offline
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:750`: the Anniversaries offline delete message
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:751`: no delete is sent
  - `tests/e2e/settings/events-write-failures.spec.ts:252` (e2e) [P1] a delete of an event deleted elsewhere is done, and it leaves the list
    - `tests/e2e/settings/events-write-failures.spec.ts:275`: the app returns to the Dates list
    - `tests/e2e/settings/events-write-failures.spec.ts:276`: no error is shown
    - `tests/e2e/settings/events-write-failures.spec.ts:277`: the event is gone from the list
  - `tests/e2e/settings/events-write-failures.spec.ts:164` (e2e) [P2] DE.5-E2E-002b a rejected delete carries the service message into the event page
    - `tests/e2e/settings/events-write-failures.spec.ts:203`: the failure reason is shown
    - `tests/e2e/settings/events-write-failures.spec.ts:209`: the event page stays
    - `tests/e2e/settings/events-write-failures.spec.ts:214`: the event is still listed
- **Gaps:**
  - Missing: No test deletes an anniversary that the partner has already deleted and checks that it leaves the list without an error; only events have that test.
- **Considered and rejected:**
  - `tests/unit/services/accountDataApis.test.ts:263` treats deleting an already-deleted row as done: Its assertions call the custom-messages delete, not the anniversary delete.
- **Recommendation:** (e2e) Given an anniversary's page is open and the row is then deleted on the server, when Delete anniversary is confirmed, then the app returns to the Dates list with no error and the anniversary is not listed.

---

#### HOME-22 (P0): Server rule: both partners can read, edit and delete every event and anniversary of the couple. A new one is always recorded under the person who added it and can never be moved to the other person; someone with no partner sees and changes only their own, and nobody outside the couple sees any.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Database tests run as each partner, an unlinked account and a stranger, and assert an allowed and a denied case for reading, editing, deleting, adding and moving both kinds of date.
- **Stated behaviours:**
  - ✅ Both partners can read the couple's events
  - ✅ Both partners can edit and delete each other's events
  - ✅ Both partners can read, edit and delete the couple's anniversaries
  - ✅ A new event or anniversary is recorded under the person who added it, never under the partner
  - ✅ A date can never be moved to the other person
  - ✅ Someone with no partner sees only their own
  - ✅ Nobody outside the couple sees or changes the couple's events or anniversaries
- **Tests:**
  - `supabase/tests/database/20_events.sql:190` (api) EV-DB-019: the linked partner reads the creator's event
    - `supabase/tests/database/20_events.sql:205`: the creator reads the partner's event
  - `supabase/tests/database/20_events.sql:247` (api) EV-DB-024: a partner's UPDATE of the creator's row affects that row
    - `supabase/tests/database/20_events.sql:252`: the row stays under the person who added it
    - `supabase/tests/database/20_events.sql:272`: a partner can delete the other's event
  - `supabase/tests/database/20_events.sql:319` (api) EV-DB-028: a user cannot insert an event under their partner's user_id
    - `supabase/tests/database/20_events.sql:177`: a new event under oneself is accepted
  - `supabase/tests/database/20_events.sql:331` (api) EV-DB-029: a creator cannot donate a row by rewriting user_id to their partner's

  - `supabase/tests/database/20_events.sql:217` (api) EV-DB-022: an unlinked user reads none of the couple's events
    - `supabase/tests/database/20_events.sql:224`: an unlinked user reads only their own
    - `supabase/tests/database/20_events.sql:303`: an outsider's edit changes nothing
    - `supabase/tests/database/20_events.sql:308`: an outsider's delete removes nothing
  - `supabase/tests/database/27_local_data_tables.sql:237` (api) LD-DB-049: the partner's UPDATE of an anniversary affects that row
    - `supabase/tests/database/27_local_data_tables.sql:195`: the partner reads the owner's anniversary
    - `supabase/tests/database/27_local_data_tables.sql:204`: a stranger reads no anniversaries
    - `supabase/tests/database/27_local_data_tables.sql:217`: an anniversary under the partner is refused
    - `supabase/tests/database/27_local_data_tables.sql:241`: a stranger's edit changes nothing
    - `supabase/tests/database/27_local_data_tables.sql:255`: the partner can delete an anniversary
    - `supabase/tests/database/27_local_data_tables.sql:271`: moving an anniversary to the partner is refused

---

#### HOME-23 (P2): If the partner deletes a date while its page or one of its field pages is open, the page goes back to the Dates list once the server confirms it is gone. Saving an edit to a date that is already gone shows an error and removes it from every list.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The fall-back is asserted for an event page, an event field page and an anniversary page, and the failed edit removes the date in unit and browser tests. An anniversary field page and the on-screen error have no assertion.
- **Stated behaviours:**
  - ✅ An open event page goes back to the Dates list once the server confirms the event is gone
  - ✅ An open event field page goes back when the event is gone
  - ✅ An open anniversary page goes back to the Dates list once it is gone
  - ❌ An open anniversary field page goes back when the anniversary is gone
  - ✅ Saving an edit to an event that is already gone fails and removes it from every list
  - ✅ Saving an edit to an anniversary that is already gone fails and removes it from the list and the saved copy
  - ❌ The error for an edit to a date that is gone is shown on screen
- **Tests:**
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:339` (component) reads it by id, then goes back to the Dates list once
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:348`: the event is asked for by id before leaving
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:349`: the Dates list is shown
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:350`: the address is the Dates list
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:353` (component) stays when the by-id read finds it (it only fell outside the loaded window)
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:366`: the page stays when the server still has the event
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:370` (component) leaves an open field page when the event goes
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:379`: the field page gives way to the Dates list
  - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:646` (component) goes back to the Dates list once it leaves the store
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:653`: the Dates list is shown
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:654`: the address is the Dates list
  - `tests/e2e/settings/events-write-failures.spec.ts:220` (e2e) [P1] an edit of an event deleted elsewhere drops it and goes back to the Dates list
    - `tests/e2e/settings/events-write-failures.spec.ts:245`: the app returns to the Dates list
    - `tests/e2e/settings/events-write-failures.spec.ts:247`: the event is no longer listed
    - `tests/e2e/settings/events-write-failures.spec.ts:248`: the attempted name is not listed
  - `tests/unit/stores/accountDataSlices.anniversaries.test.ts:126` (unit) drops an anniversary whose edit finds no row, and still reports the failure
    - `tests/unit/stores/accountDataSlices.anniversaries.test.ts:133`: the edit reports a failure
    - `tests/unit/stores/accountDataSlices.anniversaries.test.ts:137`: the anniversary leaves the list
    - `tests/unit/stores/accountDataSlices.anniversaries.test.ts:138`: the anniversary leaves the saved copy
- **Gaps:**
  - Missing: No test opens an anniversary field page (Name, Date or Note), removes the anniversary, and checks the page goes back to the Dates list.
  - Missing: No test checks that an error is shown on screen when an edit is saved to a date that is already gone; the tests check only that the save reports a failure and the date leaves the lists.
- **Recommendation:** (component) Given an anniversary's Name page is open, when the anniversary leaves the store, then the Dates list is shown; and given an edit is saved to a date the server no longer has, then the error text is visible before the page leaves.

---

#### HOME-24 (P1): Together since is a date and a time that cannot be in the future. Either partner can set it and the last save wins. It needs a linked partner ("Link a partner first to set your start date") and a connection ("You are offline. Couple settings need a connection to save."), and its row cannot be opened until the couple's data has loaded.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Component tests cover the field, the future refusal, the offline refusal and the disabled row; a database test and a two-browser test show either partner saving with the last save kept; a unit test shows the no-partner refusal (matched on "Link a partner", not the whole sentence). Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ Together since is one date-and-time field
  - ✅ A date and time in the future cannot be saved
  - ✅ Either partner can set it and the last save wins
  - ❌ Without a linked partner the save is refused with "Link a partner first…"
  - ✅ Offline the save is refused with "You are offline. Couple settings need a connection to save."
  - ✅ The Date row cannot be opened until the couple's data has loaded
- **Tests:**
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:482` (component) keeps Save off for a start in the future, tomorrow and a minute from now
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:487`: tomorrow cannot be saved
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:489`: a minute from now cannot be saved
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:490`: nothing is sent
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:425` (component) refuses offline before any request, in the Error box, keeping the field
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:438`: the Couple settings offline message is shown
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:441`: no save is sent
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:442`: the typed value is kept
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:275` (component) leaves the Date row empty and disabled until the couple settings have loaded
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:280`: the Date row is disabled before the data loads
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:282`: it shows neither Not set nor Loading
  - `tests/e2e/settings/couple-start-date.spec.ts:49` (e2e) [P1] a date saved by one partner shows on the other after reload
    - `tests/e2e/settings/couple-start-date.spec.ts:128`: the partner's save is accepted by the server
    - `tests/e2e/settings/couple-start-date.spec.ts:139`: the other partner reads the same date
    - `tests/e2e/settings/couple-start-date.spec.ts:150`: the other partner's field holds it
  - `supabase/tests/database/28_couple_settings.sql:179` (api) CS-DB-017: the other partner can update the start date with an upsert
    - `supabase/tests/database/28_couple_settings.sql:158`: one partner creates the start date
    - `supabase/tests/database/28_couple_settings.sql:190`: the first partner reads the newer date
    - `supabase/tests/database/28_couple_settings.sql:193`: one row holds the couple's date
  - `tests/unit/stores/coupleSettings.test.ts:251` (unit) an edit with no partner is refused and sends nothing
    - `tests/unit/stores/coupleSettings.test.ts:254`: the save is refused with the Link a partner message
    - `tests/unit/stores/coupleSettings.test.ts:255`: nothing is sent
- **Gaps:**
  - Missing: Without a linked partner the save is refused with "Link a partner first…": The store test shows the save is refused and nothing is sent, but it matches only the words "Link a partner", and no component or e2e test shows the sentence "Link a partner first to set your start date" on the Together since page, so the quoted wording is not pinned.

---

#### HOME-25 (P2): The Wedding date is any real date, past or future, that either partner can set. While one is set, a "Clear" button puts it back to "Not set" and returns to the Dates list; offline, Clear and Save are refused with a message. The server lets only the two partners read or write the couple's start and wedding dates.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests cover the date rules, Clear and both offline refusals; a two-browser test shows the partner setting and clearing it; database tests assert both partners allowed and outsiders denied.
- **Stated behaviours:**
  - ✅ The Wedding date accepts any real date, past or future
  - ✅ Either partner can set it
  - ✅ A "Clear" button shows only while a date is set
  - ✅ Clear puts it back to "Not set" and returns to the Dates list
  - ✅ Offline, Clear is refused with a message
  - ✅ Offline, Save is refused with a message
  - ✅ The server lets the two partners read and write the couple's start and wedding dates
  - ✅ The server lets nobody else read or write them
- **Tests:**
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:650` (component) opens a loaded Not set from the list; saves any date, even a future one
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:669`: a future wedding date is saved
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:672`: the list shows the saved date
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:563` (component) clears online, returns to the Dates list and its Wedding row reads Not set
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:571`: Clear saves an empty date
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:572`: the Dates list is shown
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:574`: the Wedding row reads Not set
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:593` (component) refuses offline before any request, in the page Error box
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:601`: the offline message is shown for Clear
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:604`: nothing is sent
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:677` (component) keeps Save off for an empty value, and refuses offline with the field kept
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:685`: an empty date cannot be saved
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:693`: the offline message is shown for Save
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:696`: nothing is sent
  - `tests/e2e/settings/birthdays-wedding.spec.ts:270` (e2e) [P1] a wedding date the partner saves shows on this Home, and clearing it brings back Date TBD
    - `tests/e2e/settings/birthdays-wedding.spec.ts:322`: the partner's save is accepted by the server
    - `tests/e2e/settings/birthdays-wedding.spec.ts:341`: the other partner sees the saved date
    - `tests/e2e/settings/birthdays-wedding.spec.ts:351`: the clear is accepted by the server
    - `tests/e2e/settings/birthdays-wedding.spec.ts:354`: the Wedding row reads Not set again
  - `supabase/tests/database/28_couple_settings.sql:241` (api) CS-DB-021: an outsider reads no couple row
    - `supabase/tests/database/28_couple_settings.sql:220`: the other partner reads the wedding date
    - `supabase/tests/database/28_couple_settings.sql:225`: the other partner can clear it
    - `supabase/tests/database/28_couple_settings.sql:244`: an outsider cannot create the row
    - `supabase/tests/database/28_couple_settings.sql:255`: an outsider cannot set the wedding date
    - `supabase/tests/database/28_couple_settings.sql:270`: an unlinked account reads nothing

---

#### HOME-26 (P1): Your own birthday can be set to any real date from 1 Jan 1900 up to yesterday. The partner's birthday is shown read-only with "{name} sets this in their Profile." The server grants a person write access to their own birthday only; that only they and their partner can read it is taken from the migration's note, and the read rule itself is UNVERIFIED.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** The date range is asserted on the Profile birthday page, which is the same page the Dates path opens; the read-only partner row and its line are asserted in component and browser tests. At the server, the allowed write is the browser test and the column grant, and the denied write is a database test that targets the partner row with the name column (the rule is per row, so it covers the birthday too).
- **Stated behaviours:**
  - ✅ Your own birthday cannot be before 1 Jan 1900
  - ✅ Your own birthday can be at most yesterday
  - ✅ Your birthday's Date row on the Dates pages opens that same birthday field
  - ✅ The partner's birthday is shown read-only
  - ✅ It carries the line "{name} sets this in their Profile."
  - ✅ The server lets a person write their own birthday
  - ✅ The server refuses a write to another person's profile row
  - ✅ The partner can read the birthday and an outsider cannot read the profile
- **Tests:**
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:746` (component) keeps Save off for today and for a later day, and sends nothing
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:752`: today cannot be saved
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:755`: a later day cannot be saved
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:758`: nothing is sent
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:762` (component) accepts yesterday, the latest date the field offers
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:767`: the latest date offered is yesterday
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:769`: yesterday can be saved
  - `src/components/Settings/__tests__/Settings.profile.test.tsx:776` (component) keeps Save off for a birthday before 1900 (a mistyped year)
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:781`: the earliest date offered is 1 Jan 1900
    - `src/components/Settings/__tests__/Settings.profile.test.tsx:784`: an earlier year cannot be saved
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:792` (component) is titled with the partner's name, a read-only Date row, Footnote, no Remind
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:799`: the Date row is not a button
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:801`: no editable Date row
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:802`: the footnote names the partner
  - `tests/e2e/settings/birthdays-wedding.spec.ts:172` (e2e) [P1] a birthday the partner saves in Settings shows on this Home after reload
    - `tests/e2e/settings/birthdays-wedding.spec.ts:232`: the owner's own birthday write is accepted by the server
    - `tests/e2e/settings/birthdays-wedding.spec.ts:255`: the other partner reads the saved birthday
  - `supabase/tests/database/25_profile_name_email_ownership.sql:260` (api) PROF-DB-027: the owner's write against the partner row matches no row
    - `supabase/tests/database/25_profile_name_email_ownership.sql:123`: signed-in accounts may write the birthday column
    - `supabase/tests/database/25_profile_name_email_ownership.sql:269`: the partner's row is untouched

---

#### HOME-27 (P2): A reload on a one-field page or an add form shows the page above it. A reload on an event's or anniversary's page shows its title and nothing else until the date is loaded, then the page, or the Dates list if it no longer exists. All dates show offline from the copy saved on the device, and sign-out clears them from the screen and deletes that copy.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component and browser tests cover each reload rule; four offline browser tests show every kind of date from the saved copy; browser and unit tests show sign-out emptying the screen and deleting the copies.
- **Stated behaviours:**
  - ✅ A reload on a one-field page shows the page above it
  - ✅ A reload on an add form shows the Dates list
  - ✅ A reload on an event's page shows its title and nothing else until the event is loaded, then the page
  - ✅ A reload on an event's page shows the Dates list if the event no longer exists
  - ✅ A reload on an anniversary's page shows its title and nothing else until loaded, then the page, or the Dates list if it is gone
  - ✅ Events show offline from the copy saved on the device
  - ✅ Anniversaries show offline from the saved copy
  - ✅ The start date, wedding date and birthdays show offline from the saved copy
  - ✅ Sign-out clears the dates from the screen
  - ✅ Sign-out deletes the saved copy
- **Tests:**
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:501` (component) is titled `Event` with nothing under the bar until its own load answers
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:506`: only the title shows first
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:507`: no page content yet
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:514`: the page fills in once the event is loaded
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:584` (component) falls back to the Dates list once, under StrictMode, only after the by-id read also finds nothing
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:592`: the page waits for the server
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:597`: then the Dates list is shown
  - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:406` (component) is titled `Anniversary` with nothing under the bar until its own load answers
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:411`: only the title shows first
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:412`: no page content yet
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:419`: the page fills in once loaded
  - `tests/e2e/navigation/settings-navigation-rules.spec.ts:132` (e2e) [P1] should reload a one-field page and a form page to the page above them
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:148`: a reloaded one-field page shows the page above
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:165`: a reloaded add form shows the Dates list
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:166`: the form is not shown
  - `tests/e2e/offline/events-offline-copy.spec.ts:69` (e2e) [P1] events loaded once online are listed offline on Home and on the Dates list
    - `tests/e2e/offline/events-offline-copy.spec.ts:94`: the copy is saved on the device
    - `tests/e2e/offline/events-offline-copy.spec.ts:104`: the event is listed offline
    - `tests/e2e/offline/events-offline-copy.spec.ts:114`: the Dates list shows it after a reload with the server unreachable
  - `tests/e2e/auth/logout.spec.ts:436` (e2e) [P1] deletes the outgoing account's saved anniversaries, custom messages and favorites from the device
    - `tests/e2e/auth/logout.spec.ts:494`: none of the account's saved copies remain after sign-out
    - `tests/e2e/auth/logout.spec.ts:498`: the anniversary is not left in local storage

---

#### HOME-28 (P2): In the iPhone app only (not the website or the Home Screen web app), each date's page has a "Remind me" switch, on by default, with the note "A month and a week before." An event has it only while upcoming, and an anniversary only once it is saved to the account. It cannot be changed offline ("You are offline. Reminders need a connection to save."), and while the main Date reminders switch is off it is disabled with "Date reminders are off. Turn them on in Notifications." Each person's choices are private to them and follow their account.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests, with the app told it runs in the iPhone shell, assert the switch, its default, its notes, when it shows, the offline refusal and the disabled state; browser tests show it absent on the website; database tests show the choices are private. No test runs in the real iPhone shell.
- **Stated behaviours:**
  - ✅ The Remind me switch is absent on the website and where the reminders plugin is missing
  - ✅ In the iPhone app each date's page has a Remind me switch, on by default
  - ✅ It carries the note "A month and a week before."
  - ✅ An event has it only while upcoming
  - ✅ An anniversary has it only once saved to the account
  - ✅ Offline it cannot be changed, with "You are offline. Reminders need a connection to save."
  - ✅ While the main Date reminders switch is off it is disabled with "Date reminders are off. Turn them on in Notifications."
  - ✅ Each person's choices are private to them
  - ✅ Each person's choices follow their account
- **Tests:**
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:869` (component) on %s is on by default, and a tap turns its own key off
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:879`: the switch is on by default
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:882`: the note "A month and a week before."
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:885`: a tap saves that date's own choice
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:922` (component) is disabled with the Notifications Footnote while Date reminders is off
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:927`: the switch is disabled
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:930`: the note says Date reminders are off
  - `src/components/Settings/__tests__/Settings.datePages.test.tsx:935` (component) refuses offline before any request, leaving the switch as it was
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:943`: the Reminders offline message is shown
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:946`: nothing is sent
    - `src/components/Settings/__tests__/Settings.datePages.test.tsx:947`: the switch is unchanged
  - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:318` (component) has the same rows and Delete, and no Remind me
    - `src/components/Settings/__tests__/Settings.eventPages.test.tsx:333`: a past event has no Remind me
  - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:362` (component) is hidden while the anniversary has no server id
    - `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:367`: no Remind me before the anniversary is saved to the account
  - `supabase/tests/database/38_countdown_marks.sql:175` (api) MARKS-018: another account reads no mark of the owner
    - `supabase/tests/database/38_countdown_marks.sql:124`: the owner reads their own choices
    - `supabase/tests/database/38_countdown_marks.sql:181`: another account cannot add one for the owner
    - `supabase/tests/database/38_countdown_marks.sql:191`: another account cannot delete the owner's

---

#### HOME-29 (P1): The iPhone app schedules reminders at 9:00 local time: "Tomorrow: {name}" the day before every date and "Today: {name}" on the day for everything except events. With Remind me on, it adds "In a month: {name}" and "In a week: {name}". The names are the event's or anniversary's name, "Our anniversary" (the start date each year, never the original day), "Wedding day" then "Wedding anniversary" once it has passed, and "{name} turns {age}" or "You turn {age}"; only the 64 soonest are scheduled.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Every stated rule is planning logic, and unit tests assert each wording, time, name and the 64 limit, plus the list handed to the phone. The phone itself is a stand-in in these tests; no automated test reads the reminders a real iPhone or simulator holds. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ Reminders are scheduled at 9:00 local time
  - ✅ "Tomorrow: {name}" is planned the day before every date
  - ✅ "Today: {name}" is planned on the day for everything except events
  - ✅ With Remind me on, "In a month: {name}" and "In a week: {name}" are added
  - ✅ The start date is named "Our anniversary", each year and never on the original day
  - ✅ The wedding is "Wedding day", then "Wedding anniversary" once it has passed
  - ✅ Birthdays read "{name} turns {age}" or "You turn {age}"
  - ✅ Only the 64 soonest are scheduled
  - ❌ The planned list is handed to the phone numbered from 1 with its title and time
- **Tests:**
  - `src/services/__tests__/dateReminders.test.ts:52` (unit) plans only a day-before reminder, at 9:00 local
    - `src/services/__tests__/dateReminders.test.ts:55`: an event gets only "Tomorrow" at 9:00
    - `src/services/__tests__/dateReminders.test.ts:56`: the moment is 9:00 local the day before
  - `src/services/__tests__/dateReminders.test.ts:90` (unit) plans a day-before and an on-the-day reminder
    - `src/services/__tests__/dateReminders.test.ts:93`: an anniversary gets "Tomorrow" and "Today"
  - `src/services/__tests__/dateReminders.test.ts:321` (unit) adds In a month and In a week for an event 40 days ahead, beside Tomorrow
    - `src/services/__tests__/dateReminders.test.ts:327`: "In a month" and "In a week" are added
    - `src/services/__tests__/dateReminders.test.ts:332`: the month reminder is at 9:00
  - `src/services/__tests__/dateReminders.test.ts:267` (unit) plans "Wedding anniversary" for the next year once the wedding has passed
    - `src/services/__tests__/dateReminders.test.ts:268`: a past wedding is named "Wedding anniversary"
  - `src/services/__tests__/dateReminders.test.ts:299` (unit) skips an occurrence on or before the start date itself
    - `src/services/__tests__/dateReminders.test.ts:303`: no reminder on the original start day
    - `src/services/__tests__/dateReminders.test.ts:304`: none on the start day itself
  - `src/services/__tests__/dateReminders.test.ts:585` (unit) keeps the soonest 64 of 70 (50 events and 10 anniversaries)
    - `src/services/__tests__/dateReminders.test.ts:603`: exactly 64 are kept
    - `src/services/__tests__/dateReminders.test.ts:604`: they are the 64 soonest
- **Gaps:**
  - Missing: The planned list is handed to the phone numbered from 1 with its title and time: This is the step where the iPhone actually gets the reminders, and every cited test replaces @capacitor/local-notifications with a mock, and nothing that runs the shell (scripts/sim-driver has the `sim pending` and `sim dates` commands but no check script for date reminders) asserts it.
- **Considered and rejected:**
  - `scripts/sim-driver/test-pending.zsh:2` Checks `sim pending`'s decoder (pending.py) and `sim schedule`'s validation: It checks the simulator tool that reads scheduled notifications against saved fixtures, not the app's reminders; it is also not run by CI.

---

#### HOME-30 (P1): The Notifications page in the iPhone app has a "Date reminders" switch ("At 9:00 the day before, and on the day for birthdays and anniversaries."); off cancels every scheduled reminder and on schedules them again. Reminders are rebuilt from the data saved on the phone at sign-in, when notification permission is granted, on each return to the app, and whenever a date or a switch changes. They are left untouched if any needed saved data is missing, are scheduled only when notifications are allowed, are all cancelled on sign-out, and a tapped reminder opens Home.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** A component test asserts the switch and its note, and unit tests with the real store and saved copies assert each trigger, the untouched case, the permission rule, the sign-out cancel and the tap to Home. The phone is a stand-in throughout; no automated test checks the real iPhone shell. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ The Notifications page has a "Date reminders" switch with its note
  - ❌ Turning it off cancels every scheduled reminder
  - ❌ Turning it on schedules them again
  - ✅ Reminders are rebuilt from the data saved on the phone at sign-in
  - ✅ Reminders are rebuilt when notification permission is granted
  - ✅ Reminders are rebuilt on each return to the app
  - ✅ Reminders are rebuilt whenever a date or a switch changes
  - ✅ Reminders are left untouched if any needed saved data is missing
  - ❌ Reminders are scheduled only when notifications are allowed
  - ❌ All reminders are cancelled on sign-out
  - ❌ A tapped reminder opens Home
- **Tests:**
  - `src/components/Settings/__tests__/NotificationsPage.test.tsx:164` (component) puts the Footnote under the Reminders card
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:168`: the note reads "At 9:00 the day before, and on the day for birthdays and anniversaries."
  - `tests/unit/stores/dateRemindersAtLaunch.test.ts:534` (unit) re-plans on a write of the row: off cancels, on schedules again
    - `tests/unit/stores/dateRemindersAtLaunch.test.ts:540`: switching off cancels
    - `tests/unit/stores/dateRemindersAtLaunch.test.ts:541`: and schedules nothing
    - `tests/unit/stores/dateRemindersAtLaunch.test.ts:544`: switching on schedules again
    - `tests/unit/stores/dateRemindersAtLaunch.test.ts:545`: with the reminders planned from the saved dates
  - `tests/unit/stores/dateRemindersAtLaunch.test.ts:358` (unit) makes no plugin call, and keeps the pending list, when the %s copy is missing
    - `tests/unit/stores/dateRemindersAtLaunch.test.ts:364`: nothing is read from the phone
    - `tests/unit/stores/dateRemindersAtLaunch.test.ts:365`: nothing is cancelled
    - `tests/unit/stores/dateRemindersAtLaunch.test.ts:367`: nothing is scheduled
  - `tests/unit/stores/dateRemindersAtLaunch.test.ts:265` (unit) cancels pending reminders and schedules nothing when permission is not granted
    - `tests/unit/stores/dateRemindersAtLaunch.test.ts:272`: old reminders are cancelled
    - `tests/unit/stores/dateRemindersAtLaunch.test.ts:273`: nothing is scheduled without permission
    - `tests/unit/stores/dateRemindersAtLaunch.test.ts:274`: the person is not asked for permission
  - `tests/unit/stores/dateRemindersAtLaunch.triggers.test.ts:183` (unit) re-plans when the app returns to the foreground, and not when it is hidden
    - `tests/unit/stores/dateRemindersAtLaunch.triggers.test.ts:186`: nothing happens while hidden
    - `tests/unit/stores/dateRemindersAtLaunch.triggers.test.ts:192`: a return to the app re-plans
    - `tests/unit/stores/dateRemindersAtLaunch.triggers.test.ts:195`: from the saved dates
  - `tests/unit/App.localCopyRefresh.test.tsx:372` (component) re-plans with the start's identity when the push registration starts
    - `tests/unit/App.localCopyRefresh.test.tsx:377`: a granted permission starts one re-plan
    - `tests/unit/App.localCopyRefresh.test.tsx:378`: for the signed-in account
- **Gaps:**
  - Missing: Turning it off cancels every scheduled reminder: The tests show the web code asks the plugin to cancel ids 1 to 64 and schedule nothing, but that the iPhone's reminders are really gone is not shown: every cited test replaces @capacitor/local-notifications with a mock, and nothing that runs the shell (scripts/sim-driver has the `sim pending` and `sim dates` commands but no check script for date reminders) asserts it.
  - Missing: Turning it on schedules them again: The tests show the web code calls the plugin's schedule again when the saved switch turns on, but that the iPhone really holds the reminders again is not shown: every cited test replaces @capacitor/local-notifications with a mock, and nothing that runs the shell (scripts/sim-driver has the `sim pending` and `sim dates` commands but no check script for date reminders) asserts it.
  - Missing: Reminders are scheduled only when notifications are allowed: The tests show the web code schedules nothing when the plugin answers prompt or denied, but the answer itself and the scheduling both come from a mock: every cited test replaces @capacitor/local-notifications with a mock, and nothing that runs the shell (scripts/sim-driver has the `sim pending` and `sim dates` commands but no check script for date reminders) asserts it.
  - Missing: All reminders are cancelled on sign-out: The tests show sign-out calls the cancel function and that it asks the plugin to cancel ids 1 to 64, but that the iPhone's reminders are really removed is not shown: every cited test replaces @capacitor/local-notifications with a mock, and nothing that runs the shell (scripts/sim-driver has the `sim pending` and `sim dates` commands but no check script for date reminders) asserts it.
  - Missing: A tapped reminder opens Home: The test fires the tap callback by hand on a mocked plugin; on the phone a tap passes through the shell's own Swift notification handler (ios/App/App/PushPresentation.swift) first, and nothing runs that for a date reminder.

### Daily question, streak and Partner page

#### DAILY-01 (P1): Daily is one of the five dock buttons (the old `/mood` address opens it too). It shows today's date and one "{This} or {That}?" question shared by the couple.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Playwright tests against the real app establish the dock button, the /mood redirect and the shared question; a component test establishes the date line.
- **Stated behaviours:**
  - ✅ Daily is one of the five dock buttons and one tap opens it at /daily
  - ✅ The old /mood address opens Daily (and the address becomes /daily)
  - ✅ Daily shows the day's date under "Today's question"
  - ✅ Daily shows one "{This} or {That}?" question, the same for both partners
- **Tests:**
  - `tests/e2e/navigation/dock.spec.ts:55` (e2e) [P1] should show the dock and the gear without any tap
    - `tests/e2e/navigation/dock.spec.ts:65`: the dock holds exactly five buttons
    - `tests/e2e/navigation/dock.spec.ts:67`: their labels in order are Home, Daily, Love Notes, Photos, Partner
  - `tests/e2e/navigation/dock.spec.ts:79` (e2e) [P1] should reach each destination in one tap with aria-current following
    - `tests/e2e/navigation/dock.spec.ts:89`: a tap on the Daily button lands on /daily
    - `tests/e2e/navigation/dock.spec.ts:97`: the Daily button is marked current
  - `tests/e2e/navigation/routing.spec.ts:31` (e2e) [P0] should load correct view from direct URL
    - `tests/e2e/navigation/routing.spec.ts:39`: a direct load of /mood shows the Daily view
    - `tests/e2e/navigation/routing.spec.ts:43`: the Daily dock button is current
    - `tests/e2e/navigation/routing.spec.ts:46`: the address is rewritten to /daily
  - `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:71` (component) header: "Today's question" as plain text and the snapshot's date, the question stays the h1
    - `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:77`: the header reads "Today's question"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:78`: the date line shows the day's date as weekday, month and day
  - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:35` (e2e) [P0] both partners see one question, a pick waits, and the second pick reveals both
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:78`: the worker's Daily shows the question the server assigned
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:79`: the partner's Daily shows the same question
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:83`: the question text is "{This} or {That}?" built from the two options

---

#### DAILY-02 (P1): The server picks the question the first time either partner opens that date, and both partners get the same one. A question the couple wrote that is due comes first; otherwise it is a random one from the 520 built-in questions plus the couple's own already-asked ones, with no repeat until all have been used.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Database tests establish the one-day-per-pair assignment, written-question priority and the no-repeat cycle, and an end-to-end test shows both partners the same question. The pool size is pinned as at least 500 (not exactly 520) and that the draw is random is not asserted. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ The server creates one day for the pair when a partner first opens that date, and a repeat returns the same one
  - ✅ Both partners get the same day and the same question
  - ✅ A question the couple wrote that is due is asked first, the same for both
  - ✅ Otherwise the question is drawn from the built-in pool plus the couple's own already-asked written questions, never another couple's
  - ✅ No question repeats until every one in the pool has been used
  - ❌ That the pool question is picked at random: the tests only show each question comes up once per cycle, which a fixed order would also pass.
  - ❌ That there are 520 built-in questions: the only count check (43_daily_question_pool.sql, POOL-001) is "at least 500".
- **Tests:**
  - `supabase/tests/database/40_daily_question_gate.sql:388` (api) DAILY-035: both fetch the same day_id
    - `supabase/tests/database/40_daily_question_gate.sql:393`: DAILY-036: and the same question
    - `supabase/tests/database/40_daily_question_gate.sql:406`: DAILY-037: one day row exists for the pair after both opened it
    - `supabase/tests/database/40_daily_question_gate.sql:875`: DAILY-077: a repeat assignment for the date returns the same row
    - `supabase/tests/database/40_daily_question_gate.sql:987`: DAILY-086: three days draw three different questions in cycle 1
    - `supabase/tests/database/40_daily_question_gate.sql:995`: DAILY-087: the next three draw all three again in cycle 2
    - `supabase/tests/database/40_daily_question_gate.sql:1010`: DAILY-089: none of the pair's draws is an unasked written question
  - `supabase/tests/database/42_daily_question_written_questions.sql:309` (api) WRITE-016: the next day asks the written question, for A
    - `supabase/tests/database/42_daily_question_written_questions.sql:314`: WRITE-017: and for the partner
    - `supabase/tests/database/42_daily_question_written_questions.sql:387`: WRITE-023: a written question targeted two dates on is asked on that date
    - `supabase/tests/database/42_daily_question_written_questions.sql:625`: WRITE-051: a cycle holds the built-in questions and the written one, once each
    - `supabase/tests/database/42_daily_question_written_questions.sql:634`: WRITE-052: the next cycle draws the asked written question again from the pool
    - `supabase/tests/database/42_daily_question_written_questions.sql:643`: WRITE-053: it was asked once in each cycle
    - `supabase/tests/database/42_daily_question_written_questions.sql:667`: WRITE-055: no day of any pair asks another pair's written question
  - `supabase/tests/database/43_daily_question_pool.sql:163` (api) POOL-009: N consecutive days draw N distinct questions, all in cycle 1
    - `supabase/tests/database/43_daily_question_pool.sql:69`: POOL-001: the seeded built-in pool holds at least 500 questions
    - `supabase/tests/database/43_daily_question_pool.sql:171`: POOL-010: every seeded question was used once the cycle is done
    - `supabase/tests/database/43_daily_question_pool.sql:188`: POOL-011: the day after opens cycle 2 with a seeded question
  - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:35` (e2e) [P0] both partners see one question, a pick waits, and the second pick reveals both
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:78`: the worker's screen shows the one assigned question
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:79`: the partner's screen shows the same one
- **Gaps:**
  - Missing: That the pool question is picked at random: the tests only show each question comes up once per cycle, which a fixed order would also pass.
  - Missing: That there are 520 built-in questions: the only count check (43_daily_question_pool.sql, POOL-001) is "at least 500".

---

#### DAILY-03 (P1): Each partner's "today" follows their own phone: the server works out the date from the time zone the phone reports. Partners in different time zones can be on different dates' questions for a few hours.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Database tests show the date follows the zone a call reports and that each pick lands on its own local date; a unit test shows the app sends the device zone. The different-dates case is shown by one caller reporting two zones at the same instant, not by two partners side by side.
- **Stated behaviours:**
  - ✅ The phone sends its time zone name and offset with each read of today's question, and the server records them
  - ✅ The server works out the date from the zone reported (the name, or the offset when the name is unknown)
  - ✅ Each partner's pick counts for the date on their own clock, so people in different zones can be on different dates
- **Tests:**
  - `supabase/tests/database/40_daily_question_gate.sql:938` (api) DAILY-083: a named zone dates the fetch
    - `supabase/tests/database/40_daily_question_gate.sql:943`: DAILY-084: at the same instant a call with an unknown name and a -12:00 offset gets the date of that offset, a different date
  - `supabase/tests/database/41_daily_question_own_clocks.sql:166` (api) CLOCK-009: a late pick is stored on its own day
    - `supabase/tests/database/41_daily_question_own_clocks.sql:214`: CLOCK-014: partners an hour apart, each picking at 23:30 on their own clock, both land on the one day
    - `supabase/tests/database/41_daily_question_own_clocks.sql:225`: CLOCK-016: the later partner's answer is for that date and shows both
    - `supabase/tests/database/41_daily_question_own_clocks.sql:458`: CLOCK-042: get_daily_day records the caller's reported zone
    - `supabase/tests/database/41_daily_question_own_clocks.sql:473`: CLOCK-043: and a linked caller's zone too
  - `src/api/__tests__/dailyQuestionApi.test.ts:80` (unit) sends the zone pair with an east-positive offset and the report instant
    - `src/api/__tests__/dailyQuestionApi.test.ts:85`: the app calls get_daily_day with the device zone name, its offset and the instant

---

#### DAILY-04 (P1): To answer, tap one of the two options and then "Send my pick"; Send is disabled until an option is chosen and while sending. A pick can never be changed: the server keeps the first one and a repeat just returns it.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** An end-to-end test covers pick and send, component tests cover both disabled states, and database tests show a repeat returns the first pick unchanged. No test asserts the button reads "Send my pick". Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ Tapping an option and then Send sends the pick and shows it as the own pick
  - ✅ Send is disabled until an option is chosen
  - ✅ Send (and both options) are disabled while the pick is sending, and a second tap sends nothing
  - ✅ A pick cannot be changed: the options are gone once it is in, and a repeat send returns the stored first pick unchanged
  - ❌ The button's words "Send my pick": every test finds the button by its test id and none asserts its label.
- **Tests:**
  - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:35` (e2e) [P0] both partners see one question, a pick waits, and the second pick reveals both
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:87`: Send is disabled before an option is chosen
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:91`: the pick request answers 200
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:92`: the waiting card shows
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:94`: the own pick shows the chosen option
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:96`: the options are gone after the pick
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:107`: and still gone after a reload
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:137` (component) enables send once an option is chosen, then sends it and shows the waiting screen
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:144`: the tapped option is marked chosen
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:147`: the chosen option is sent for the shown day
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:74` (component) no picks: shows the question as plain text, two options, a disabled send and the partner status
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:84`: Send is disabled with nothing chosen
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:618` (component) while a pick is sending, both options and Send are disabled
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:628`: Send is disabled while sending
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:629`: the options are disabled while sending
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:632`: a second tap on Send sends nothing more
  - `supabase/tests/database/40_daily_question_gate.sql:740` (api) DAILY-063: a repeat submit returns the stored choice
    - `supabase/tests/database/40_daily_question_gate.sql:745`: DAILY-064: and the first pick time
    - `supabase/tests/database/40_daily_question_gate.sql:750`: DAILY-065: there is still one row
    - `supabase/tests/database/40_daily_question_gate.sql:756`: DAILY-066: the stored zone and choice are untouched
  - `supabase/tests/database/41_daily_question_own_clocks.sql:512` (api) CLOCK-048: and a repeat through the client RPC returns it unchanged, out of window and off the day

- **Gaps:**
  - Missing: The button's words "Send my pick": every test finds the button by its test id and none asserts its label.

---

#### DAILY-05 (P0): Picking is blind: before your own pick you see only "{Partner} has picked" or "hasn't picked yet". The server hands over the partner's choice only once your own pick for that day exists and the day belongs to your current couple.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Database tests assert both the denied case (no choice before the own pick, or outside the current couple) and the allowed case, and an end-to-end test shows the two status lines with no reveal.
- **Stated behaviours:**
  - ✅ Before your own pick you see only "{Partner} hasn't picked yet" or "{Partner} has picked", and no reveal
  - ✅ Denied: before the caller's own pick every server answer hides the partner's choice, and the picks table cannot be read directly
  - ✅ Allowed: once the caller's own pick exists the server returns the partner's choice
  - ✅ The choice is released only for a day of the caller's current couple
- **Tests:**
  - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:35` (e2e) [P0] both partners see one question, a pick waits, and the second pick reveals both
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:86`: before any pick the status says the partner hasn't picked yet
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:118`: after the first pick the partner's screen says "has picked"
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:119`: with no reveal
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:120`: and no partner pick on the page
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:126` (component) partner picked: says so and shows no partner choice
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:131`: the status reads "Jessie has picked"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:133`: no partner pick is shown
  - `supabase/tests/database/40_daily_question_gate.sql:517` (api) DAILY-047: and my_choice, partner_choice and same are all null
    - `supabase/tests/database/40_daily_question_gate.sql:462`: DAILY-042: B cannot select daily_picks directly before picking
    - `supabase/tests/database/40_daily_question_gate.sql:524`: DAILY-048: no "this" or "that" value appears anywhere in B's answer
    - `supabase/tests/database/40_daily_question_gate.sql:581`: DAILY-049: the gate returns B nothing before B's own pick
    - `supabase/tests/database/40_daily_question_gate.sql:591`: DAILY-051: the snapshot is null for a viewer outside the pair
    - `supabase/tests/database/40_daily_question_gate.sql:665`: DAILY-058: B's pick reveals A's choice
    - `supabase/tests/database/40_daily_question_gate.sql:720`: DAILY-061: A then sees B's choice
    - `supabase/tests/database/40_daily_question_gate.sql:770`: DAILY-067: after B links to someone else the gate no longer releases A's pick on the old day
    - `supabase/tests/database/40_daily_question_gate.sql:793`: DAILY-100: relinking the same partner releases it again

---

#### DAILY-06 (P1): With only your pick in, you see "Your pick" with its time, "Your half is in. The streak lights up when {partner} answers too.", and a dashed "Waiting on {partner}" card. A partner with no name is called "your partner".

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** End-to-end and component tests establish the own pick with its time, the "Your half is in" sentence, the waiting card and the nameless-partner wording. The "Your pick" label text and the card's dashed border are not asserted anywhere. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ With only your pick in, your pick shows with the time it was made
  - ✅ The line "Your half is in. The streak lights up when {partner} answers too." shows
  - ✅ A "Waiting on {partner}" card shows
  - ✅ A partner with no name is called "your partner" in both
  - ❌ The label "Your pick" over the pick is never checked: every test reads only the option text inside the card (test id daily-my-pick sits on the text, not the label), and no test anywhere looks for the words "Your pick" on the waiting screen.
  - ❌ The waiting card being drawn with a dashed outline is never checked: the one test whose title says "dashed" (DailyQuestion.nudge.test.tsx:104) asserts only the card's words.
- **Tests:**
  - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:35` (e2e) [P0] both partners see one question, a pick waits, and the second pick reveals both
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:92`: the waiting card is visible after the own pick
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:94`: the own pick shows the chosen option
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:95`: with its time as h:mm AM/PM
  - `tests/e2e/daily/daily-streak.spec.ts:115` (e2e) [P0] seeded days show a grey chip, the own pick says it waits, and the partner pick turns it orange
    - `tests/e2e/daily/daily-streak.spec.ts:206`: the sentence reads "Your half is in. The streak lights up when {partner name} answers too."
    - `tests/e2e/daily/daily-streak.spec.ts:209`: the waiting card is visible
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:154` (component) waiting: shows the own pick and its time as h:mm AM/PM
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:160`: the own pick text shows
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:161`: the time reads 10:45 AM
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:162`: the card reads "Waiting on Jessie"
  - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:104` (component) shows the dashed waiting card with the partner line and an enabled Nudge button
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:110`: the card reads "Waiting on Jessie"
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:103` (component) a nameless linked partner: "Your partner" starts a sentence, "your partner" sits within one
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:109`: the card reads "Waiting on your partner"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:110`: the sentence reads "...when your partner answers too."
- **Gaps:**
  - Missing: The label "Your pick" over the pick is never checked: every test reads only the option text inside the card (test id daily-my-pick sits on the text, not the label), and no test anywhere looks for the words "Your pick" on the waiting screen.
  - Missing: The waiting card being drawn with a dashed outline is never checked: the one test whose title says "dashed" (DailyQuestion.nudge.test.tsx:104) asserts only the card's words.

---

#### DAILY-07 (P1): Once both have picked, the reveal shows "You" and the partner's pick with "Same picks" or "Different picks". "Reply in Love Notes" opens Love Notes with that question attached to the reply.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** End-to-end tests establish the reveal, "Different picks" and the reply opening Love Notes with the question attached; a component test and a database test establish "Same picks". The "You" label on the reveal card itself is not asserted. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ Once both have picked, the reveal shows your pick and the partner's pick
  - ✅ The mark reads "Different picks" when they differ
  - ✅ The mark reads "Same picks" when they match
  - ✅ "Reply in Love Notes" opens Love Notes with that question and both picks attached to the reply
  - ❌ The label "You" over your own pick on the reveal is never checked: tests read only the option texts (daily-reveal-mine, daily-reveal-partner) and the whole reveal for the two option texts; no test looks for the word "You" there.
- **Tests:**
  - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:35` (e2e) [P0] both partners see one question, a pick waits, and the second pick reveals both
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:132`: the reveal shows after the second pick
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:133`: with the own pick
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:134`: and the partner's pick
    - `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:135`: and the mark "Different picks"
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:167` (component) reveal with different picks: both option texts and "Different picks"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:175`: the own pick slot shows the own option
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:176`: the partner slot shows the partner's option
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:177`: the mark reads "Different picks"
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:180` (component) reveal with the same pick: "Same picks"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:185`: the mark reads "Same picks"
  - `tests/e2e/notes/love-notes-reply.spec.ts:277` (e2e) [P0] the reply bar shows the question and picks, X stops it, a view change keeps it and a reload drops it
    - `tests/e2e/notes/love-notes-reply.spec.ts:285`: the reveal's button reads "Reply in Love Notes"
    - `tests/e2e/notes/love-notes-reply.spec.ts:290`: tapping it opens Love Notes with the reply bar (the helper asserts both)
    - `tests/e2e/notes/love-notes-reply.spec.ts:291`: the bar shows that day's question
    - `tests/e2e/notes/love-notes-reply.spec.ts:292`: the own pick as "You: ..."
    - `tests/e2e/notes/love-notes-reply.spec.ts:293`: and the partner's pick by name
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:188` (component) reveal: Reply in Love Notes is the card's one action, and starts the reply then opens Love Notes
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:204`: the reply draft holds the day, the question and both picks
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:211`: Love Notes is opened once
  - `supabase/tests/database/40_daily_question_gate.sql:847` (api) DAILY-073: matching choices mark Same
    - `supabase/tests/database/40_daily_question_gate.sql:665`: DAILY-058: differing choices come back with same false
- **Gaps:**
  - Missing: The label "You" over your own pick on the reveal is never checked: tests read only the option texts (daily-reveal-mine, daily-reveal-partner) and the whole reveal for the two option texts; no test looks for the word "You" there.

---

#### DAILY-08 (P1): The partner's pick appears without a reload, on any screen: their app sends a signal naming only the day (never the choice) and yours re-reads the day and the streak. The same re-read runs when the app comes back to the front, when the live connection (re)joins, and 5 seconds after local midnight (once more 5 seconds later if the old date is still showing).

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Two-browser end-to-end tests establish the live pick, the reveal and the effect on another screen; hook tests establish the three other triggers (front, rejoin, midnight) and a unit test the day-only payload.
- **Stated behaviours:**
  - ✅ The partner's pick, and then the reveal, appear on an open Daily with no reload
  - ✅ It also reaches another screen: on Home the dock flame turns orange when the partner answers
  - ✅ The signal names only the day, never the choice, and the receiver re-reads that one day
  - ✅ The same re-read of the day and the streak runs when the app comes back to the front
  - ✅ It runs each time the live connection joins or rejoins
  - ✅ It runs 5 seconds after local midnight, and once more 5 seconds later if the old date is still showing
- **Tests:**
  - `tests/e2e/daily/daily-question-live-pick.spec.ts:61` (e2e) [P0] the partner's pick and the reveal show on an open Daily with no reload
    - `tests/e2e/daily/daily-question-live-pick.spec.ts:124`: the channel join starts its own read of the day
    - `tests/e2e/daily/daily-question-live-pick.spec.ts:148`: the receiver's re-read of the named day answers 200
    - `tests/e2e/daily/daily-question-live-pick.spec.ts:149`: the partner's open page says "has picked"
    - `tests/e2e/daily/daily-question-live-pick.spec.ts:152`: it read no day but the named one
    - `tests/e2e/daily/daily-question-live-pick.spec.ts:169`: after the second pick the first page shows the reveal with no reload
    - `tests/e2e/daily/daily-question-live-pick.spec.ts:172`: with the mark "Different picks"
    - `tests/e2e/daily/daily-question-live-pick.spec.ts:173`: again with no read but the named day
  - `tests/e2e/daily/daily-dock-flame.spec.ts:79` (e2e) [P0] the partner's answer turns the flame orange on Home with no reload
    - `tests/e2e/daily/daily-dock-flame.spec.ts:114`: on Home, before the partner answers, the Daily button has no flame
    - `tests/e2e/daily/daily-dock-flame.spec.ts:136`: after the partner's pick it turns orange without a reload
  - `src/api/__tests__/dailyQuestionApi.test.ts:373` (unit) sends daily_pick with the day id alone to the partner's mood topic
    - `src/api/__tests__/dailyQuestionApi.test.ts:380`: the broadcast payload is the day id and nothing else
  - `src/hooks/__tests__/useDailyPickListener.test.ts:141` (unit) re-reads today on every SUBSCRIBED, and on no other status
    - `src/hooks/__tests__/useDailyPickListener.test.ts:148`: each join re-reads the day
    - `src/hooks/__tests__/useDailyPickListener.test.ts:149`: and the streak
    - `src/hooks/__tests__/useDailyPickListener.test.ts:152`: an error, timeout or close re-reads nothing
  - `src/hooks/__tests__/useDailyDayRereads.test.ts:177` (unit) re-reads the day and the streak on each visibilitychange to visible, and not to hidden
    - `src/hooks/__tests__/useDailyDayRereads.test.ts:182`: going to the background reads nothing
    - `src/hooks/__tests__/useDailyDayRereads.test.ts:188`: each return to the front re-reads the day
    - `src/hooks/__tests__/useDailyDayRereads.test.ts:189`: and the streak
  - `src/hooks/__tests__/useDailyDayRereads.test.ts:115` (unit) reads once more 5 s later when the answer is still the old date, and only once
    - `src/hooks/__tests__/useDailyDayRereads.test.ts:124`: one read at 00:00:05 local
    - `src/hooks/__tests__/useDailyDayRereads.test.ts:127`: none before 5 more seconds pass
    - `src/hooks/__tests__/useDailyDayRereads.test.ts:130`: a second read 5 seconds later when the old date is still shown
    - `src/hooks/__tests__/useDailyDayRereads.test.ts:131`: with the streak
    - `src/hooks/__tests__/useDailyDayRereads.test.ts:135`: and no third read
- **Considered and rejected:**
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:65` mounts the listener that shows the partner's pick without a reload: The listener hook is replaced by a mock and the only assertion is that the mock was called; nothing about a pick showing is established.

---

#### DAILY-09 (P1): A pick is refused, and nothing is sent, when the phone's date is no longer the question's date. A notice says "The date has changed since this question was shown. Check today's question and pick again." and today's question loads.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A component test on the real store establishes the refusal, the notice and the reload of today's question. The notice text is compared with the app's own constant, so no test pins the sentence word for word, and there is no end-to-end test of this path.
- **Stated behaviours:**
  - ✅ A pick is refused, with no request sent, when the phone's date is past the question's date
  - ✅ A notice with the date-changed sentence shows above the card
  - ✅ Today's question loads in its place
- **Tests:**
  - `src/components/DailyQuestion/__tests__/DailyQuestion.dayChanged.test.tsx:60` (component) device date past the shown day: no request, the new question, and the notice above it
    - `src/components/DailyQuestion/__tests__/DailyQuestion.dayChanged.test.tsx:72`: the new day's question replaces the old one
    - `src/components/DailyQuestion/__tests__/DailyQuestion.dayChanged.test.tsx:75`: the notice shows the date-changed message
    - `src/components/DailyQuestion/__tests__/DailyQuestion.dayChanged.test.tsx:76`: as a status line
    - `src/components/DailyQuestion/__tests__/DailyQuestion.dayChanged.test.tsx:77`: no pick request was made
  - `tests/unit/stores/dailyQuestionSlice.submit.test.ts:272` (unit) refuses a pick on a day the device no longer shows: no request, a re-read, day-changed
    - `tests/unit/stores/dailyQuestionSlice.submit.test.ts:276`: the pick is refused as day-changed with the notice text
    - `tests/unit/stores/dailyQuestionSlice.submit.test.ts:282`: no request is sent
    - `tests/unit/stores/dailyQuestionSlice.submit.test.ts:285`: the store then holds today's day

---

#### DAILY-10 (P1): The server also refuses a pick whose time is more than 5 minutes ahead of the server's clock or more than 5 minutes before the question was created ("Your phone's clock looks wrong…"). It refuses one whose date, in the zone it was made in, is not the question's date, or one for a day that is not the caller's couple's.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Database tests assert an allowed and a denied case for each of the four refusals, and an end-to-end test shows the clock sentence on screen.
- **Stated behaviours:**
  - ✅ Denied: a pick time more than 5 minutes ahead of the server's clock; allowed: 4 minutes ahead
  - ✅ Denied: a pick time more than 5 minutes before the question was created; allowed: 4 minutes before
  - ✅ The refusal is shown as "Your phone's clock looks wrong…"
  - ✅ Denied: a pick whose date, in the zone it was made in, is not the question's date; allowed: one on its date
  - ✅ Denied: a pick for a day that is not the caller's couple's; allowed: the couple's own
- **Tests:**
  - `supabase/tests/database/41_daily_question_own_clocks.sql:234` (api) CLOCK-017: a picked_at six minutes ahead of `at` is refused with DQ002
    - `supabase/tests/database/41_daily_question_own_clocks.sql:166`: CLOCK-009: a pick on its own local date is stored
    - `supabase/tests/database/41_daily_question_own_clocks.sql:186`: CLOCK-012: a pick dated after midnight for yesterday's day is refused with DQ001
    - `supabase/tests/database/41_daily_question_own_clocks.sql:241`: CLOCK-018: six minutes before the day was created is refused
    - `supabase/tests/database/41_daily_question_own_clocks.sql:255`: CLOCK-020: four minutes ahead is stored
    - `supabase/tests/database/41_daily_question_own_clocks.sql:263`: CLOCK-021: four minutes before the day was created is stored
    - `supabase/tests/database/41_daily_question_own_clocks.sql:271`: CLOCK-022: inside the window but dated the next day in its zone is refused with DQ001
    - `supabase/tests/database/41_daily_question_own_clocks.sql:480`: CLOCK-044: the client RPC refuses six minutes ahead of now with DQ002
    - `supabase/tests/database/41_daily_question_own_clocks.sql:486`: CLOCK-045: and a pick in a zone on another date with DQ001
  - `supabase/tests/database/40_daily_question_gate.sql:601` (api) DAILY-052: a partnered outsider cannot pick on another couple's day
    - `supabase/tests/database/40_daily_question_gate.sql:446`: DAILY-041: a partner's pick on the couple's own day is accepted
    - `supabase/tests/database/40_daily_question_gate.sql:608`: DAILY-053: an unlinked outsider is refused
  - `src/api/__tests__/dailyQuestionApi.test.ts:782` (unit) maps a %s refusal to a refused error with its own sentence
    - `src/api/__tests__/dailyQuestionApi.test.ts:801`: the DQ002 refusal becomes the "Your phone's clock looks wrong…" sentence
  - `tests/e2e/daily/daily-question-offline-pick.spec.ts:256` (e2e) [P1] a pick sent before the day existed is refused with DQ002 and gives the options back
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:291`: the server answers 400
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:292`: with code DQ002
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:294`: the page shows the clock sentence

---

#### DAILY-11 (P0): A pick made offline, or one whose request is lost on the way, is kept on the phone with the moment and time zone it was made in. The card shows "Your pick" and "Waiting for a connection to send your pick." (or "Sending your pick…" when online), never a reveal.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** An end-to-end offline test, component tests and store tests establish the kept pick, both status sentences and the absence of a reveal. The "Your pick" label text is not asserted. Lowered from FULL by the independent check: No test asserts the label "Your pick" on the card; every test reads only the chosen option's text, so dropping the label would fail nothing.
- **Stated behaviours:**
  - ✅ A pick made offline is kept on the phone with the moment and time zone it was made in, and nothing is sent
  - ✅ A pick whose request is lost on the way is kept the same way
  - ✅ Offline the card shows your pick and "Waiting for a connection to send your pick."
  - ✅ Online it says "Sending your pick…" instead
  - ✅ A kept pick never shows a reveal, even when the partner has picked
  - ❌ The card shows the label "Your pick"
- **Tests:**
  - `tests/e2e/daily/daily-question-offline-pick.spec.ts:113` (e2e) [P0] queues offline beside a partner pick, then sends and reveals on reconnect
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:193`: the line reads "Waiting for a connection to send your pick."
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:196`: the own pick shows the chosen option
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:197`: the partner status still says "has picked"
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:200`: no reveal shows
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:201`: no pick request was made offline
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:205`: the device's queue holds one row for that day
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:208`: with the choice, not failed
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:222`: the request sent later carries the kept moment, zone name and offset
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:380` (component) offline send: queues the pick, sends nothing, and shows it as the own pick with no options
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:389`: the waiting-for-a-connection line shows
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:392`: nothing is sent
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:393`: the own pick shows
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:400`: no reveal
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:403` (component) a pick queued after a failed send while online says it is sending, and waiting once offline
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:413`: a lost request online shows "Sending your pick…"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:424`: and the waiting line once offline
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:431` (component) a queued pick with the partner already picked shows "has picked", never the reveal
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:442`: the status says the partner has picked
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:443`: no reveal shows
  - `tests/unit/stores/dailyQuestionSlice.submit.test.ts:366` (unit) queues the pick with the instant and zone it was made in, shows it waiting and sends it from the queue
    - `tests/unit/stores/dailyQuestionSlice.submit.test.ts:381`: a pick whose request failed in transit is stored with its moment and zone
    - `tests/unit/stores/dailyQuestionSlice.submit.test.ts:387`: and re-sent with them
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:169` (unit) queues the pick with its instant and zone, sends nothing, and shows the row
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:175`: offline, nothing is sent
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:176`: the stored row holds the day, choice, moment and zone
- **Gaps:**
  - Missing: No test asserts the label "Your pick" on the card; every test reads only the chosen option's text, so dropping the label would fail nothing.

---

#### DAILY-12 (P0): Kept picks are sent automatically at app start and when the connection returns, oldest first, and count for their own date even after midnight. If the server cannot be reached while online, sending is retried after 5, 10, 20 and 40 seconds, then every 60 seconds.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** The reconnect send is proven end to end, and order, own-date and the retry schedule by store tests on the real queue. The start-up send is proven in two halves: the app test shows the app asks for the send (mocked there), and the store tests show what the real send does.
- **Stated behaviours:**
  - ✅ Kept picks are sent when the app starts signed in
  - ✅ Kept picks are sent when the connection returns, once
  - ✅ They go oldest first
  - ✅ A pick sent after midnight still counts for its own date (its own moment and zone are sent, and the server stores it on that date)
  - ✅ While online with the server unreachable, sending is retried after 5, 10, 20 and 40 seconds, then every 60 seconds
- **Tests:**
  - `tests/e2e/daily/daily-question-offline-pick.spec.ts:113` (e2e) [P0] queues offline beside a partner pick, then sends and reveals on reconnect
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:221`: on reconnect the kept pick is sent and answers 200
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:229`: the reveal shows
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:239`: it was sent exactly once
  - `tests/unit/App.localCopyRefresh.test.tsx:518` (component) on signed-in start
    - `tests/unit/App.localCopyRefresh.test.tsx:522`: the app calls the queue send on a signed-in start (the send itself is a mock here)
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:495` (unit) sends oldest first and skips a failed row
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:505`: the rows are sent in order of the time they were picked
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:117` (unit) is queued at 23:50 offline and sent at 00:10 with its own day, instant and zone pair
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:140`: the real send goes out once
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:141`: with the day, moment and zone of the pick, not of the send
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:156` (unit) retries after 5 s, 10 s, 20 s, 40 s, then every 60 s, and stops once a pass completes
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:165`: no retry happens before each delay ends
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:167`: one retry happens at 5, 10, 20, 40, 60 and 60 seconds (the until helper asserts the call count at its line 83)
  - `supabase/tests/database/41_daily_question_own_clocks.sql:166` (api) CLOCK-009: a late pick is stored on its own day


---

#### DAILY-13 (P1): If the server refuses a kept pick for good, the options come back with the reason shown and the pick is never re-sent; refused picks for other days are cleared once today's question loads. Unsent picks survive a reload and sign-out and go out when that same account signs in again.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** The refusal path is proven end to end; clearing old refusals, surviving sign-out and the re-send on sign-in are proven by store tests on the real on-device queue, and the reload case by a component test that mounts fresh over a stored row.
- **Stated behaviours:**
  - ✅ When the server refuses a kept pick for good, the options come back with the reason shown
  - ✅ The refused pick is never sent again
  - ✅ Refused picks for other days are cleared once today's question loads
  - ✅ An unsent pick survives a reload
  - ✅ An unsent pick survives sign-out
  - ✅ It goes out when that same account signs in again
- **Tests:**
  - `tests/e2e/daily/daily-question-offline-pick.spec.ts:256` (e2e) [P1] a pick sent before the day existed is refused with DQ002 and gives the options back
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:293`: the failure box shows
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:294`: with the server's reason
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:296`: the options are back
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:298`: and Send
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:303`: the kept row is marked failed
    - `tests/e2e/daily/daily-question-offline-pick.spec.ts:311`: the refused pick was sent exactly once
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:495` (unit) sends oldest first and skips a failed row
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:505`: a failed row is not sent
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:506`: and stays in the queue
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:646` (unit) is deleted from the account's queue and from the shown rows
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:652`: after today's question loads a refused pick for another day is gone from the queue
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:653`: and from the screen state
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:447` (component) a pending queued row shows after a reload
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:465`: a fresh mount shows the kept pick as waiting
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:466`: with its option
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:832` (unit) keeps the rows on disk and clears the view's copy
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:841`: after sign-out the kept row is still stored
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:291` (unit) sends the row the sign-out kept
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:295`: nothing is sent while signed out
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:302`: the same account signing in sends it
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:303`: and the queue is empty

---

#### DAILY-14 (P1): Today's question saved on the phone shows first, including after a reload, and offline it stays up with no error. With nothing saved it says "Loading today's question…"; a failed load shows the reason with Retry, keeps what is on screen, and never turns into the "link" invitation or undoes a reveal.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Every state is established end to end or by component tests except the wording of the loading line, which no test reads. The keeps-what-is-on-screen case is shown with a waiting pick on screen, not with a reveal.
- **Stated behaviours:**
  - ✅ Today's question saved on the phone shows first, including after a reload, with no loading line on any frame
  - ✅ Offline the saved question stays up with no error, no invitation and no loading line
  - ✅ With nothing saved, a loading line shows until the first answer arrives
  - ❌ That loading line reads "Loading today's question…"
  - ✅ A failed load shows the reason with Retry
  - ✅ A failed load keeps what is on screen and does not undo a pick already shown
  - ✅ A failed load never turns into the "link" invitation
- **Tests:**
  - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:80` (e2e) [P1] today's question loaded online is shown offline after a reload
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:110`: after a reload with the read failing, the saved question is visible
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:118`: offline it still shows the same question
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:119`: no invitation
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:120`: no loading line
  - `tests/e2e/navigation/views-first-frame.spec.ts:198` (e2e) [P0] ${name}: ${way}
    - `tests/e2e/navigation/views-first-frame.spec.ts:222`: Daily and its saved reveal are visible after a dock tap (online and offline) and after a reload
    - `tests/e2e/navigation/views-first-frame.spec.ts:243`: no recorded frame draws the loading line or a spinner
  - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:123` (e2e) [P1] with nothing saved and no answer, Daily shows an error and never the invitation
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:138`: a failed first load shows the error box
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:140`: and no invitation
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:148`: Retry offline shows the offline reason
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:150`: still no invitation
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:318` (component) offline with today saved: the saved question, no error, no invitation, no loading line
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:329`: the saved question shows
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:331`: no error shows
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:223` (component) shows the loading line while the first fetch is pending
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:229`: the loading line is present while nothing is saved and the first read is open
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:233`: it goes when the answer arrives
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:367` (component) load fails after a snapshot: the snapshot stays and the error shows
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:375`: the reason shows
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:376`: the waiting card stays
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:377`: with the own pick
- **Gaps:**
  - Missing: No test reads the words of the loading line ("Loading today's question…"); tests only check that the line is present or absent.
- **Recommendation:** (component) Given nothing is saved on the device and the first read of today's question has not answered, when Daily opens, then the loading line reads "Loading today's question…".

---

#### DAILY-15 (P1): With no partner linked, Daily shows no question, only "Link with your partner" with a "Go to Partner" button. It is replaced by the question without a reload when the partner request is accepted.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Two end-to-end tests establish the invitation, the button and the live switch to the question on acceptance, and a database test the server answer.
- **Stated behaviours:**
  - ✅ With no partner linked the server answers "unlinked" and creates no day
  - ✅ Daily then shows no question and no options, only "Link with your partner"
  - ✅ "Go to Partner" opens Partner
  - ✅ When the partner request is accepted, the invitation gives way to the question with no reload
- **Tests:**
  - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:44` (e2e) [P1] an account with no partner sees the invitation and Go to Partner opens Partner
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:66`: the server answers {status: unlinked}
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:67`: the invitation shows
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:68`: with the heading "Link with your partner"
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:69`: no question
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:70`: no options
    - `tests/e2e/daily/daily-question-offline-and-invite.spec.ts:74`: the button lands on /partner
  - `tests/e2e/daily/daily-question-partner-linked.spec.ts:60` (e2e) [P1] an open Daily shows today's question once the partner accepts, with no reload
    - `tests/e2e/daily/daily-question-partner-linked.spec.ts:100`: the invitation shows while unlinked
    - `tests/e2e/daily/daily-question-partner-linked.spec.ts:125`: after the partner accepts, the open page's next read answers ok
    - `tests/e2e/daily/daily-question-partner-linked.spec.ts:139`: the assigned question shows
    - `tests/e2e/daily/daily-question-partner-linked.spec.ts:140`: the invitation is gone
    - `tests/e2e/daily/daily-question-partner-linked.spec.ts:141`: still on /daily
  - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:257` (component) unlinked: the invitation, and no question and no pick control
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:263`: the heading reads "Link with your partner"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:267`: the button reads "Go to Partner"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:268`: no question
  - `supabase/tests/database/40_daily_question_gate.sql:353` (api) DAILY-032: an unlinked caller gets {status: unlinked}
    - `supabase/tests/database/40_daily_question_gate.sql:358`: DAILY-033: and no day row is created

---

#### DAILY-16 (P1): Partners take turns by calendar date to write the next question. After the writer's own pick is confirmed by the server, on that same date, a sheet "Write tomorrow's question?" opens with This and That fields, a live "{Partner} will see" preview, "Send for tomorrow" and "No thanks, pick one for us"; it never opens for a pick still waiting offline.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A database test establishes the alternating turns, an end-to-end test that only the writer is asked after their pick, and component tests the sheet's contents and the offline-pick and other-date cases.
- **Stated behaviours:**
  - ✅ Partners take turns by calendar date to be the writer
  - ✅ Only the writer is asked: the other partner never sees the sheet
  - ✅ The sheet "Write tomorrow's question?" opens after the writer's own pick is confirmed, not before
  - ✅ It opens only on that same date: not for a day that is no longer the device's today
  - ✅ It has This and That fields, "Send for tomorrow" and "No thanks, pick one for us"
  - ✅ A "{Partner} will see" preview follows the typing
  - ✅ It never opens for a pick still waiting offline
- **Tests:**
  - `supabase/tests/database/40_daily_question_gate.sql:885` (api) DAILY-078: the writer alternates by date, user_a first on an even day count
    - `supabase/tests/database/40_daily_question_gate.sql:892`: DAILY-079: each partner is told whether the turn is theirs
  - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:143` (e2e) [P0] only the writer is asked, after their pick, and again after a reload
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:147`: no sheet on the writer's page before their pick
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:149`: the other partner picks and gets no sheet
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:159`: the sheet shows right after the writer's pick
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:160`: titled "Write tomorrow's question?"
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:161`: and not on the other partner's page
  - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:114` (component) the writer with a confirmed pick: opens at once with the mock-up copy
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:124`: a This field
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:125`: a That field
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:129`: the button "Send for tomorrow"
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:130`: the button "No thanks, pick one for us"
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:133`: the preview label "Jessie will see"
  - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:550` (component) follows the typing, trimmed, with the case kept as typed
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:555`: the preview updates after the first field
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:557`: and reads the whole question after the second
  - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:209` (component) a queued pick alone never opens it
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:222`: the pick is waiting to be sent
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:223`: no sheet is shown
  - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:258` (component) does not open on a day that is not the device's today
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:262`: no sheet for a day that is not today

---

#### DAILY-17 (P1): Written-question limits are judged by the server: each option 1 to 40 characters after trimming spaces, the two different ignoring capitals, only the day's writer, only after their own pick, only while it is still that date for them, once per day. The app does not check first; a refusal's reason (or the offline sentence) shows in the sheet, which stays open.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Database tests assert an allowed and a denied case for every limit, and end-to-end tests show a real refusal and the offline sentence in the sheet.
- **Stated behaviours:**
  - ✅ Each option must be 1 to 40 characters after trimming: blank and 41 characters are refused, 40 and padded text are accepted and stored trimmed
  - ✅ The two options must differ ignoring capitals
  - ✅ Only the day's writer may write: the other partner is refused
  - ✅ Only after their own pick
  - ✅ Only while it is still that date for them
  - ✅ Once per day: a second send returns the stored question unchanged
  - ✅ The app does not check first: Send is enabled with empty fields and the text goes as typed
  - ✅ A refusal's reason shows in the sheet, which stays open, and nothing is written
  - ✅ Offline, the offline sentence shows in the sheet, which stays open, and no request is made
- **Tests:**
  - `supabase/tests/database/42_daily_question_written_questions.sql:488` (api) WRITE-031: a blank first text is refused with DQ003
    - `supabase/tests/database/42_daily_question_written_questions.sql:260`: WRITE-009: the writer before their own pick is refused
    - `supabase/tests/database/42_daily_question_written_questions.sql:267`: WRITE-010: the partner who picked but is not the writer is refused
    - `supabase/tests/database/42_daily_question_written_questions.sql:321`: WRITE-018: a second send with other texts returns the stored question
    - `supabase/tests/database/42_daily_question_written_questions.sql:326`: WRITE-019: and the stored row is unchanged
    - `supabase/tests/database/42_daily_question_written_questions.sql:493`: WRITE-032: a whitespace-only option is refused
    - `supabase/tests/database/42_daily_question_written_questions.sql:508`: WRITE-035: a 41-character option is refused
    - `supabase/tests/database/42_daily_question_written_questions.sql:513`: WRITE-036: for the second option too
    - `supabase/tests/database/42_daily_question_written_questions.sql:518`: WRITE-037: options equal ignoring capitals and padding are refused
    - `supabase/tests/database/42_daily_question_written_questions.sql:529`: WRITE-039: a 40-character and a padded option are accepted
    - `supabase/tests/database/42_daily_question_written_questions.sql:533`: WRITE-040: and stored trimmed
    - `supabase/tests/database/42_daily_question_written_questions.sql:551`: WRITE-041: a send after the date ended in the zone of the pick is refused
    - `supabase/tests/database/42_daily_question_written_questions.sql:566`: WRITE-044: a send still on that date is accepted
    - `supabase/tests/database/42_daily_question_written_questions.sql:692`: WRITE-056: through the client RPC the non-writer is refused
    - `supabase/tests/database/42_daily_question_written_questions.sql:700`: WRITE-057: and the writer before their own pick
    - `supabase/tests/database/42_daily_question_written_questions.sql:710`: WRITE-058: the writer's send after their pick is accepted
  - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:267` (e2e) [P0] Tea / tea is refused: the reason shows and nothing is written
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:284`: the server answers 400 for Tea / tea
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:285`: the reason "The two options must differ" shows in the sheet
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:288`: the sheet stays open
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:289`: nothing was written
  - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:235` (e2e) [P1] offline, Send makes no request and says it needs a connection
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:249`: the offline sentence shows in the sheet
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:252`: the sheet stays open
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:253`: no request was made
  - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:564` (component) is enabled with empty fields: the client does not pre-validate
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:567`: Send is enabled with both fields empty
  - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:570` (component) sends the raw texts once, and closes for good when write.done comes back
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:580`: the texts are sent as typed, padding included
  - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:592` (component) a server refusal keeps the sheet open and shows the reason
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:604`: the server's reason shows
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:606`: the sheet stays open

---

#### DAILY-18 (P2): A written question is asked on the next date that has no question yet, normally tomorrow. If the partner's clock has already opened tomorrow, the sheet names the weekday instead ("Write Saturday's question?"), and if the date moved while the sheet was open, a line after sending says "{Partner} gets it on Sunday."

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Database tests establish where a written question lands, including when the partner is a day ahead, and component tests the weekday wording and the "gets it on Sunday" line. The weekday and moved-date wording have no end-to-end test.
- **Stated behaviours:**
  - ✅ A written question is asked on the next date that has no question yet, normally tomorrow
  - ✅ When the partner's clock has already opened tomorrow, the question goes to the date after it
  - ✅ The sheet then names the weekday ("Write Saturday's question?") instead of tomorrow
  - ✅ If the date moved while the sheet was open, one line after sending says "{Partner} gets it on Sunday."
- **Tests:**
  - `supabase/tests/database/42_daily_question_written_questions.sql:282` (api) WRITE-012: the writer's texts are stored trimmed, targeted at the next date
    - `supabase/tests/database/42_daily_question_written_questions.sql:309`: WRITE-016: and that date asks it
    - `supabase/tests/database/42_daily_question_written_questions.sql:363`: WRITE-065: once the partner who is ahead opened the next date, the target shown is the date after
    - `supabase/tests/database/42_daily_question_written_questions.sql:380`: WRITE-022: the stored target is the date after the open one
    - `supabase/tests/database/42_daily_question_written_questions.sql:387`: WRITE-023: and that date asks it
    - `supabase/tests/database/42_daily_question_written_questions.sql:715`: WRITE-059: through the client RPC the question is targeted at tomorrow
  - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:174` (component) names the target date's weekday when the question goes to a later date
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:179`: the title, line and button all name Saturday
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:185`: the dialog is named "Write Saturday's question?"
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:186`: and never says tomorrow
  - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:307` (component) %s: one line names the real day, and the prompt still follows
    - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:313`: the line reads "Jessie gets it on Saturday." or "...on Sunday." for the moved date
    - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:314`: and is visible
  - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:143` (e2e) [P0] only the writer is asked, after their pick, and again after a reload
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:160`: in the normal case the sheet says "Write tomorrow's question?"

---

#### DAILY-19 (P2): "No thanks" is remembered on this device for that day (the last 31 are kept; another device may ask again). A tap outside or Escape hides the sheet only until Daily is next opened, and a sent question ends it for the day.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** End-to-end tests establish No thanks, the tap outside and the sent question; a component test Escape; a unit test the 31-day cap. "Another device may ask again" is shown only by the answer never leaving the device, not with a second device.
- **Stated behaviours:**
  - ✅ "No thanks" is remembered for that day: the sheet does not return after a reload
  - ✅ It is kept on this device only, with no request to the server (so another device may ask again)
  - ✅ Only the last 31 declined days are kept
  - ✅ A tap outside hides the sheet only until Daily is next opened
  - ✅ Escape does the same
  - ✅ A sent question ends it for the day
- **Tests:**
  - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:211` (e2e) [P0] No thanks saves the day on the device and sends nothing
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:220`: the sheet closes
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:221`: no request was made
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:225`: the day is saved in the device's declined list
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:231`: after a reload the sheet does not return
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:232`: and still no request
  - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:168` (e2e) [P1] a tap on the scrim hides the sheet until the next open
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:175`: a tap outside hides it
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:178`: a reload shows it again
  - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:181` (e2e) [P0] a valid Send writes one question and the sheet never returns
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:200`: the sheet closes after the send
    - `tests/e2e/daily/daily-question-write-tomorrow.spec.ts:208`: and does not return after a reload
  - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:521` (component) Escape hides it for this mount
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:527`: Escape hides the sheet
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:531`: the next open of Daily shows it again
  - `tests/unit/services/dailyWriteDeclined.test.ts:96` (unit) keeps the newest 31 ids
    - `tests/unit/services/dailyWriteDeclined.test.ts:102`: after 34 days only 31 are kept
    - `tests/unit/services/dailyWriteDeclined.test.ts:103`: the oldest three are dropped
    - `tests/unit/services/dailyWriteDeclined.test.ts:104`: the newest is kept
  - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:660` (component) saves the day on this device, makes no request and closes
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:667`: no request is made
    - `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:668`: the day is stored on the device

---

#### DAILY-20 (P1): Right after your answer is confirmed while Daily is open (including an offline pick going through), a sheet asks once "Do you want to nudge your partner?" with Nudge and Not now. It waits behind the +1 screen and the write sheet, is not offered again after a reload, and goes away if the partner answers or the question closes.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** End-to-end tests establish the sheet after a pick, its order behind the write sheet and its absence after a reload; component tests on the real store establish the offline-pick, +1, partner-answered and question-closed cases.
- **Stated behaviours:**
  - ✅ Right after your answer is confirmed with Daily open, a sheet asks "Do you want to nudge your partner?" with Nudge and Not now
  - ✅ It is offered too when a pick kept offline goes through while Daily is open
  - ✅ It waits behind the +1 screen
  - ✅ It waits behind the write sheet and shows when that closes
  - ✅ It is offered once and not again after a reload
  - ✅ It goes away when the partner answers, and is not offered to a second picker
  - ✅ It goes away when the question closes
- **Tests:**
  - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:160` (e2e) [P1] the first picker nudges from the sheet once, the button still sends its own, and a reload offers no sheet
    - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:167`: the sheet shows right after the confirmed pick
    - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:168`: asking "Do you want to nudge your partner?"
    - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:180`: its Nudge button sends one nudge (200)
    - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:192`: after a reload no sheet is offered
  - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:258` (e2e) [P1] the writer's pick shows the write sheet and the nudge sheet follows it when it is closed by ${closes}
    - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:263`: while the write sheet is up there is no nudge sheet
    - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:268`: it shows once the write sheet is closed
    - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:279`: the second picker gets the reveal and no nudge sheet
  - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:451` (component) offers the prompt when it sends while Daily is open and the partner has not answered
    - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:459`: the sheet shows when the offline pick is confirmed
    - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:460`: beside the waiting card
  - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:575` (component) waits for the +1, then shows when it closes
    - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:585`: no sheet while the +1 screen is up
    - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:589`: the sheet shows after it is closed
  - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:613` (component) a daily_pick for that day closes the sheet and it does not return
    - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:619`: the partner's pick closes the sheet
    - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:624`: and it does not come back
  - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:740` (component) hides the sheet at the instant, with no re-read, and the unsent button goes too
    - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:752`: the sheet is still up one millisecond before the question closes
    - `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:755`: and gone at the closing instant

---

#### DAILY-21 (P1): The Waiting card has its own "Nudge {partner}" button, separate from the prompt, so each question allows at most two nudges per person. The button is greyed once used and hidden once the day has ended on the partner's clock; the server also refuses a nudge before your own pick, after the partner has picked, or after that moment.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** The button, its greyed state and the two-nudge limit are shown in a real browser, the hiding at the closing instant in a component test, and every server refusal (before the own pick, after the partner picked, after the day ended) plus an allowed case in the database tests.
- **Stated behaviours:**
  - ✅ The Waiting card has its own "Nudge {partner}" button, separate from the after-pick prompt: using one does not spend the other
  - ✅ Each question allows at most two nudges per person: one from the prompt and one from the button, and a repeat of either is refused
  - ✅ The button is greyed (disabled, marked sent) once used, and stays so after a reload
  - ✅ The button is hidden once the day has ended on the partner's clock
  - ✅ The server refuses a nudge before your own pick
  - ✅ The server refuses a nudge after the partner has picked
  - ✅ The server refuses a nudge once the day has ended on the partner's clock, and still takes one at the last second before it
- **Tests:**
  - `tests/e2e/daily/daily-question-nudge.spec.ts:56` (e2e) [P0] the button's nudge is sent once online, refused offline, and stays shown as sent after a reload, though the prompt was closed with Not now
    - `tests/e2e/daily/daily-question-nudge.spec.ts:120`: the Waiting card shows an enabled Nudge button after the prompt was closed
    - `tests/e2e/daily/daily-question-nudge.spec.ts:134`: the button is disabled once its nudge is sent
    - `tests/e2e/daily/daily-question-nudge.spec.ts:135`: the button is marked as sent
    - `tests/e2e/daily/daily-question-nudge.spec.ts:162`: after a reload the button is still disabled
  - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:160` (e2e) [P1] the first picker nudges from the sheet once, the button still sends its own, and a reload offers no sheet
    - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:182`: after the prompt's nudge the Waiting card button is still enabled
    - `tests/e2e/daily/daily-question-after-pick-nudge.spec.ts:205`: the day holds two nudge rows, one from the button and one from the prompt
  - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:104` (component) shows the dashed waiting card with the partner line and an enabled Nudge button
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:112`: the button reads "Nudge Jessie"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:113`: the button is enabled
  - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:384` (component) hides an unsent button at the instant, and not a millisecond before, with no re-read
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:396`: the button is still there one millisecond before the closing instant
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:399`: the button is gone at the closing instant
  - `supabase/tests/database/50_daily_nudges.sql:234` (api) DAILY-NUDGE-012: a nudge before the sender's own pick is DQ007
    - `supabase/tests/database/50_daily_nudges.sql:270`: DAILY-NUDGE-021: the button's nudge is taken after the prompt's
    - `supabase/tests/database/50_daily_nudges.sql:280`: DAILY-NUDGE-024: a second prompt nudge is refused (DQ010)
    - `supabase/tests/database/50_daily_nudges.sql:285`: DAILY-NUDGE-025: a second button nudge is refused (DQ010)
    - `supabase/tests/database/50_daily_nudges.sql:370`: DAILY-NUDGE-041: a nudge once the partner has picked is refused (DQ008)
    - `supabase/tests/database/50_daily_nudges.sql:411`: DAILY-NUDGE-048: a nudge at the partner's 23:59:59 is taken
    - `supabase/tests/database/50_daily_nudges.sql:423`: DAILY-NUDGE-050: a nudge at the partner's next midnight is refused (DQ009)
  - `tests/api/push-daily-nudge.spec.ts:90` (api) [P0] a nudge answers with its source sent and pushes the partner unless held; a repeat from the source and a nudge before one's own pick are refused, the other source is taken
    - `tests/api/push-daily-nudge.spec.ts:135`: a repeat of the prompt's nudge through the client call is refused (DQ010)
    - `tests/api/push-daily-nudge.spec.ts:140`: the button's nudge is still taken
    - `tests/api/push-daily-nudge.spec.ts:147`: a repeat of the button's nudge is refused (DQ010)
    - `tests/api/push-daily-nudge.spec.ts:156`: the partner who has not picked is refused (DQ007)

---

#### DAILY-22 (P1): A nudge gives the partner a push "{Name} nudged you" (unless they switched that push off) and a line in their notification bell. A nudge sent before 8:00 AM on the partner's clock is held and delivered between 8:00 and 8:30 their time, only if they still have not answered, and two held nudges give one push.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Tests against the local stack and the database prove the push wording, the off switch, the bell item, the hold before 8:00, the 8:00 to 8:30 release, the answered-partner case and one push for two held nudges.
- **Stated behaviours:**
  - ✅ A nudge sends the partner a push titled "{Name} nudged you"
  - ✅ No push is sent when the partner switched the nudge push off
  - ✅ A nudge adds a line to the partner's notification bell
  - ✅ A nudge sent before 8:00 AM on the partner's clock is held, with no push yet
  - ✅ A held nudge is delivered between 8:00 and 8:30 on their clock, not before and not after
  - ✅ A held nudge is delivered only if the partner still has not answered
  - ✅ Two held nudges give one push
- **Tests:**
  - `tests/api/push-daily-nudge-held.spec.ts:100` (api) [P0] two nudges held before the partner's 08:00 send one push at 08:00-08:30 through the job, and a repeat sends none
    - `tests/api/push-daily-nudge-held.spec.ts:118`: both nudges are recorded as held, not released
    - `tests/api/push-daily-nudge-held.spec.ts:128`: a held nudge sends no push
    - `tests/api/push-daily-nudge-held.spec.ts:142`: the 08:25 tick releases the earlier nudge
    - `tests/api/push-daily-nudge-held.spec.ts:143`: the second held nudge is never released
    - `tests/api/push-daily-nudge-held.spec.ts:147`: the push recorded for each of the partner's devices is titled "{Name} nudged you"
    - `tests/api/push-daily-nudge-held.spec.ts:151`: no push is recorded for the second held nudge
  - `tests/api/push-daily-nudge-held.spec.ts:215` (api) [P0] a nudge after the partner's 08:00 is not held and pushes at once, and a held one beside it is dropped at the next tick
    - `tests/api/push-daily-nudge-held.spec.ts:228`: a nudge at 08:02 is not held
    - `tests/api/push-daily-nudge-held.spec.ts:232`: it is pushed at once with the "{Name} nudged you" wording
  - `tests/api/push-daily-nudge.spec.ts:160` (api) [P0] a nudge to a partner whose nudge switch is off lands and records nothing
    - `tests/api/push-daily-nudge.spec.ts:173`: the sender answers with zero pushes for a partner whose switch is off
    - `tests/api/push-daily-nudge.spec.ts:174`: no push request is recorded
  - `supabase/tests/database/50_daily_nudges.sql:261` (api) DAILY-NUDGE-018: and is held, not released
    - `supabase/tests/database/50_daily_nudges.sql:301`: DAILY-NUDGE-027: at the partner's 07:59:59 nothing is released
    - `supabase/tests/database/50_daily_nudges.sql:306`: DAILY-NUDGE-028: at 08:00 the earlier nudge is released and the other never is
    - `supabase/tests/database/50_daily_nudges.sql:308`: DAILY-NUDGE-029: exactly one push call is queued for the two nudges
    - `supabase/tests/database/50_daily_nudges.sql:353`: DAILY-NUDGE-038: a tick at 08:30:00 is past the window and releases nothing
    - `supabase/tests/database/50_daily_nudges.sql:367`: DAILY-NUDGE-040: a partner who answered before 08:00 gets nothing
  - `supabase/tests/database/55_notification_kinds.sql:255` (api) NOTIF-KIND-017: a nudge that is not held adds an item at insert, and a held one adds none
    - `supabase/tests/database/55_notification_kinds.sql:262`: NOTIF-KIND-018: releasing a held nudge adds its item
    - `supabase/tests/database/55_notification_kinds.sql:348`: NOTIF-KIND-026: get_notification_lines returns each nudge as its own line
  - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:139` (component) words %j as "%s"
    - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:154`: the bell words a daily_nudge line as "Jessie nudged you"

---

#### DAILY-23 (P2): Offline, a nudge tap sends nothing and shows the offline sentence. A refusal shows "Your nudge could not be sent."; if the answer was lost the app checks the day again and shows "We couldn't check if your nudge went through. Try again?" only when that check fails too; "already sent" counts as sent, and the sheet cannot be dismissed mid-send.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** The offline refusal is shown in a real browser, and component tests assert each failure sentence, the re-check after a lost answer, "already sent" ending as sent and the sheet staying open during a send.
- **Stated behaviours:**
  - ✅ Offline, a nudge tap sends nothing
  - ✅ Offline, the tap shows the offline sentence
  - ✅ A refusal shows "Your nudge could not be sent."
  - ✅ When the answer was lost the app checks the day again, with no failure line meanwhile, and shows the nudge as sent when the check finds it
  - ✅ "We couldn't check if your nudge went through. Try again?" shows only when that check fails too; a check that finds no nudge says "could not be sent"
  - ✅ An "already sent" answer counts as sent: greyed, no failure line
  - ✅ The sheet cannot be dismissed while a send is in flight (Not now disabled, Escape and a scrim tap ignored)
- **Tests:**
  - `tests/e2e/daily/daily-question-nudge.spec.ts:56` (e2e) [P0] the button's nudge is sent once online, refused offline, and stays shown as sent after a reload, though the prompt was closed with Not now
    - `tests/e2e/daily/daily-question-nudge.spec.ts:125`: the offline sentence shows after an offline tap
    - `tests/e2e/daily/daily-question-nudge.spec.ts:126`: no nudge request was made offline
    - `tests/e2e/daily/daily-question-nudge.spec.ts:127`: no nudge row exists on the server
  - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:232` (component) a refusal shows the fixed line and keeps the button for another try
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:241`: a refusal shows exactly "Your nudge could not be sent."
  - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:257` (component) shows no failure line at first, keeps the button disabled until the re-read ends, then shows it sent
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:267`: a lost answer makes the app re-read the day
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:269`: no failure line shows while the check runs
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:273`: the button shows as sent when the check finds the nudge
  - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:294` (component) a re-read that fails too says it could not check, and enables Nudge
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:303`: the "could not check" sentence shows when the re-read fails too
  - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:325` (component) an "already sent" refusal ends as a sent nudge: greyed, no failure line, no second push announced
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:334`: the button is marked as sent
    - `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:336`: no failure line shows
  - `src/components/DailyQuestion/__tests__/NudgeSheet.test.tsx:92` (component) %s during a send does not close the sheet, so a failure line shows
    - `src/components/DailyQuestion/__tests__/NudgeSheet.test.tsx:112`: Escape or a scrim tap during a send does not close the sheet
    - `src/components/DailyQuestion/__tests__/NudgeSheet.test.tsx:114`: the failure line then shows on the still-open sheet

---

#### DAILY-24 (P1): The streak is counted only by the server. A date counts when both answered its question; the big number is all such dates ever, "in a row" is those since the last missed date, and a date is missed only once it has ended on both partners' clocks without both answers, so a late offline pick corrects the count.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** This is a server rule and the database tests assert each part: what counts, the total, the run, the both-clocks rule for a missed date and the correction by a late pick.
- **Stated behaviours:**
  - ✅ The streak is worked out by a server function that cannot store anything
  - ✅ A date counts only when both answered its question
  - ✅ The big number is all such dates ever, kept through missed dates
  - ✅ "In a row" is the dates since the last missed date
  - ✅ A date is missed only once it has ended on both partners' clocks without both answers
  - ✅ A late offline pick corrects the count
- **Tests:**
  - `supabase/tests/database/45_couple_streak.sql:196` (api) STREAK-010: held 2, run 0, missed 2, blue, same 1 (07-03 has no row, 07-04 one pick)
    - `supabase/tests/database/45_couple_streak.sql:144`: STREAK-004: both streak functions are stable, so neither stores a streak
    - `supabase/tests/database/45_couple_streak.sql:235`: STREAK-017: a date still open breaks nothing: 2 in a row
    - `supabase/tests/database/45_couple_streak.sql:270`: STREAK-018: a date with one pick is not counted
    - `supabase/tests/database/45_couple_streak.sql:276`: STREAK-019: once the second picks the date counts: held 3, 1 in a row
    - `supabase/tests/database/45_couple_streak.sql:366`: STREAK-026: past midnight for one partner only, the date is still open
    - `supabase/tests/database/45_couple_streak.sql:371`: STREAK-027: past midnight for both, the date is missed
    - `supabase/tests/database/45_couple_streak.sql:447`: STREAK-031: before the late pick lands the date is missed and held is 1
    - `supabase/tests/database/45_couple_streak.sql:458`: STREAK-032: after it lands the date is done: held 2, 2 in a row, none missed

---

#### DAILY-25 (P1): The streak is orange when your date is done, blue when a date was missed since the last done one, grey otherwise. That colour shows on Daily's chip (total and "N in a row"), the Partner card and the dock's Daily flame (plain when grey, unlinked or not loaded).

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** The database tests fix when each colour applies, and real-browser tests show that colour on the chip, the Partner card and the dock flame, with the plain flame covered for grey, unlinked and not loaded.
- **Stated behaviours:**
  - ✅ The streak is orange when your date is done
  - ✅ It is blue when a date was missed since the last done one
  - ✅ It is grey otherwise
  - ✅ The colour shows on Daily's chip, with the total and "N in a row"
  - ✅ The colour shows on the Partner card
  - ✅ The colour shows on the dock's Daily flame (orange, blue)
  - ✅ The dock flame is plain when the streak is grey, unlinked or not loaded
- **Tests:**
  - `tests/e2e/daily/daily-streak.spec.ts:115` (e2e) [P0] seeded days show a grey chip, the own pick says it waits, and the partner pick turns it orange
    - `tests/e2e/daily/daily-streak.spec.ts:154`: the chip is grey with nothing answered today
    - `tests/e2e/daily/daily-streak.spec.ts:155`: the chip shows the total
    - `tests/e2e/daily/daily-streak.spec.ts:156`: the chip shows "2 in a row"
    - `tests/e2e/daily/daily-streak.spec.ts:170`: the partner's Partner card is grey
    - `tests/e2e/daily/daily-streak.spec.ts:225`: the chip turns orange once both answered
    - `tests/e2e/daily/daily-streak.spec.ts:237`: the Partner card shows the same orange
  - `tests/e2e/daily/daily-streak.spec.ts:241` (e2e) [P0] a date missed yesterday shows the blue chip, the cold banner and a blue Partner card
    - `tests/e2e/daily/daily-streak.spec.ts:261`: the chip is blue after a missed date
    - `tests/e2e/daily/daily-streak.spec.ts:263`: the chip shows "0 in a row"
    - `tests/e2e/daily/daily-streak.spec.ts:272`: the Partner card is blue
  - `tests/e2e/daily/daily-dock-flame.spec.ts:79` (e2e) [P0] the partner's answer turns the flame orange on Home with no reload
    - `tests/e2e/daily/daily-dock-flame.spec.ts:114`: the dock flame is plain while the streak is grey
    - `tests/e2e/daily/daily-dock-flame.spec.ts:136`: the dock flame turns orange when the partner's answer finishes the day
  - `tests/e2e/daily/daily-dock-flame.spec.ts:146` (e2e) [P0] a frozen streak shows a blue flame, never a snowflake, and keeps it offline
    - `tests/e2e/daily/daily-dock-flame.spec.ts:171`: the dock flame is blue for a frozen streak
  - `src/components/Navigation/__tests__/AppNavigation.flame.test.tsx:81` (component) keeps the plain flame for %s
    - `src/components/Navigation/__tests__/AppNavigation.flame.test.tsx:92`: the dock flame has no colour for a grey streak, no streak read and an unlinked answer
  - `supabase/tests/database/45_couple_streak.sql:276` (api) STREAK-019: once the second picks: orange, held 3, run 1, missed 0, same 2
    - `supabase/tests/database/45_couple_streak.sql:196`: STREAK-010: the server answers blue after missed dates
    - `supabase/tests/database/45_couple_streak.sql:235`: STREAK-017: the server answers grey with nothing missed and today open
    - `supabase/tests/database/45_couple_streak.sql:306`: STREAK-023: a missed date followed by a done date is no longer blue

---

#### DAILY-26 (P2): The week row shows Sunday to Saturday of the current week as flames with weekday letters: orange for done, blue for missed, grey for the rest, today outlined until done. While blue, Daily adds "Your streak went cold": "{Yesterday was / Tuesday was / The last N days were} missed, so it's frozen at {total}. You keep the {total}. Both answer today to light it back up."

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Real-browser tests assert the Sunday-to-Saturday row, today's outline and the cold banner for one and several missed dates; component tests add the flame colours and the weekday wording.
- **Stated behaviours:**
  - ✅ The week row shows Sunday to Saturday of the current week as seven flames with weekday letters
  - ✅ A done date is an orange flame and a missed date a blue flame
  - ✅ The rest are grey flames
  - ✅ Today is outlined until it is done, then filled
  - ✅ While blue, Daily adds "Your streak went cold"
  - ✅ "Yesterday was missed, so it's frozen at {total}. You keep the {total}. Both answer today to light it back up."
  - ✅ "{Weekday} was missed…" when the missed date is not yesterday
  - ✅ "The last N days were missed…" for several missed dates
- **Tests:**
  - `tests/e2e/daily/daily-streak.spec.ts:241` (e2e) [P0] a date missed yesterday shows the blue chip, the cold banner and a blue Partner card
    - `tests/e2e/daily/daily-streak.spec.ts:265`: the banner says "Your streak went cold"
    - `tests/e2e/daily/daily-streak.spec.ts:266`: the banner holds the whole "Yesterday was missed…" sentence
    - `tests/e2e/daily/daily-streak.spec.ts:269`: the row has seven slots lettered S M T W T F S with the seeded states on their weekdays (expectWeek, lines 87-97)
  - `tests/e2e/daily/daily-streak.spec.ts:276` (e2e) [P1] several missed dates say how many days were missed
    - `tests/e2e/daily/daily-streak.spec.ts:297`: the banner says "The last 2 days were missed, so it's frozen at 1. You keep the 1."
  - `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:159` (component) one missed date that is the day before yesterday (yesterday still open): names its weekday (DW-515)
    - `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:176`: the banner names the weekday: "Tuesday was missed…"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:179`: it does not say "Yesterday"
  - `src/components/shared/__tests__/StreakRow.test.tsx:92` (component) draws a done date as a filled orange flame and a missed one as a filled blue flame, with no circle
    - `src/components/shared/__tests__/StreakRow.test.tsx:97`: a done date is a filled orange flame
    - `src/components/shared/__tests__/StreakRow.test.tsx:99`: a missed date is a filled blue flame
  - `src/components/shared/__tests__/StreakRow.test.tsx:68` (component) draws every open and upcoming date as a filled grey flame and today as a grey outline, with no circle
    - `src/components/shared/__tests__/StreakRow.test.tsx:80`: today is a grey outline
    - `src/components/shared/__tests__/StreakRow.test.tsx:83`: every other open or upcoming date is a filled grey flame
  - `tests/e2e/daily/streak-week-today.spec.ts:105` (e2e) [P1] ${scheme}: today ${done ? 'is filled orange with an ink edge once both answer' : 'stays the grey outline until both answer'}
    - `tests/e2e/daily/streak-week-today.spec.ts:154`: once both answered, today is filled orange
    - `tests/e2e/daily/streak-week-today.spec.ts:157`: until then today has no fill
    - `tests/e2e/daily/streak-week-today.spec.ts:158`: and a grey outline

---

#### DAILY-27 (P1): The last streak saved on the phone shows first, and offline. After midnight an orange streak from yesterday is shown as not yet done today with the week moved to today; the phone never changes a count or marks a date missed. A failed read keeps what is shown, and Daily shows no streak error.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** First-frame tests in a real browser show the saved streak before the server answers and offline, moved to today past midnight with counts and the stored copy untouched; the failed-read and no-error cases are asserted too.
- **Stated behaviours:**
  - ✅ The last streak saved on the phone shows first, on every frame before the server answers
  - ✅ The saved streak shows offline
  - ✅ After midnight an orange streak saved yesterday is shown as not yet done today
  - ✅ The week is moved to today
  - ✅ The phone never changes a count, and the stored copy stays as the server gave it
  - ✅ The phone never marks a date missed (the dates since are shown open)
  - ✅ A failed read keeps what is shown
  - ✅ Daily shows no streak error
- **Tests:**
  - `tests/e2e/daily/streak-new-day.spec.ts:389` (e2e) [P0] with the answer delayed, the dock, Daily and Partner show today as not yet done on every frame
    - `tests/e2e/daily/streak-new-day.spec.ts:420`: every frame after the reload shows today as not yet done while the server answer is held
    - `tests/e2e/daily/streak-new-day.spec.ts:421`: the dock flame is plain
    - `tests/e2e/daily/streak-new-day.spec.ts:437`: Daily's chip is grey
    - `tests/e2e/daily/streak-new-day.spec.ts:438`: the total is the saved one, unchanged
    - `tests/e2e/daily/streak-new-day.spec.ts:439`: Daily's row is the device's week with today open and yesterday done (expectRowOnNewDay, lines 273-307)
    - `tests/e2e/daily/streak-new-day.spec.ts:460`: the stored copy is still what the server gave yesterday
  - `tests/e2e/daily/streak-new-day.spec.ts:524` (e2e) [P0] offline, the dock, Daily and Partner keep showing today as not yet done
    - `tests/e2e/daily/streak-new-day.spec.ts:561`: offline, every frame shows today as not yet done
    - `tests/e2e/daily/streak-new-day.spec.ts:577`: Daily's chip is grey offline
    - `tests/e2e/daily/streak-new-day.spec.ts:578`: the total is unchanged offline
    - `tests/e2e/daily/streak-new-day.spec.ts:601`: the stored copy is unchanged
  - `tests/e2e/partner/partner-streak-offline.spec.ts:48` (e2e) [P1] the streak loaded online is shown offline after a reload
    - `tests/e2e/partner/partner-streak-offline.spec.ts:79`: the card shows offline from the saved copy
    - `tests/e2e/partner/partner-streak-offline.spec.ts:80`: with the same total
    - `tests/e2e/partner/partner-streak-offline.spec.ts:81`: and no error
  - `tests/e2e/partner/partner-streak-offline.spec.ts:84` (e2e) [P1] a failed streak read leaves the card on screen
    - `tests/e2e/partner/partner-streak-offline.spec.ts:108`: the card stays after the failed read
    - `tests/e2e/partner/partner-streak-offline.spec.ts:109`: with the same total
    - `tests/e2e/partner/partner-streak-offline.spec.ts:110`: and no error replaces it
  - `tests/unit/services/dailyStreakCopy.test.ts:211` (unit) shows a saved orange today as not yet done on the next date
    - `tests/unit/services/dailyStreakCopy.test.ts:217`: the moved streak is grey
    - `tests/unit/services/dailyStreakCopy.test.ts:219`: the week is the seven dates ending on the device's date, the new date open, none newly missed
    - `tests/unit/services/dailyStreakCopy.test.ts:239`: every count is unchanged
    - `tests/unit/services/dailyStreakCopy.test.ts:241`: the saved streak passed in is not changed
  - `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:271` (component) a failed streak read shows no chip and no error on Daily
    - `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:279`: no chip shows
    - `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:280`: the failure's text is not on Daily
    - `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:281`: no Daily error box shows

---

#### DAILY-28 (P1): When the total is higher than this device last celebrated, Daily shows a full-screen +1: the flame turns orange, the number rolls up with "+1", and it says "You and {partner} both answered." with "N days in a row!" and a "See {partner}'s pick" or "Continue" button. It plays once per new total per device (not on reload, a second tab or the Partner page), the first streak a device ever sees is recorded silently, and Reduce Motion shows the end state without movement.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The screen, its words, both button labels, the once-per-device rule, the silent first record and Reduce Motion are all asserted, but the two animation details the requirement names (the flame turning orange, the number rolling up) are asserted nowhere.
- **Stated behaviours:**
  - ✅ When the total is higher than this device last celebrated, Daily shows a full-screen +1 with the new total and "+1"
  - ❌ The flame turns orange on the +1 screen
  - ❌ The number rolls up from the old total to the new one
  - ✅ It says "You and {partner} both answered." with "N days in a row!"
  - ✅ The button reads "See {partner}'s pick" when the reveal is behind it, otherwise "Continue"
  - ✅ It plays once per new total per device: not again on a reload
  - ✅ It does not play twice across two tabs
  - ✅ It does not play on the Partner page, which leaves the celebrated total untouched
  - ✅ The first streak a device ever sees is recorded silently
  - ✅ Reduce Motion shows the end state without movement
- **Tests:**
  - `tests/e2e/daily/daily-streak-up.spec.ts:168` (e2e) [P0] the second picker sees it at once, and a reload never replays it
    - `tests/e2e/daily/daily-streak-up.spec.ts:179`: the +1 screen shows with the new total, "+1", the two sentences and the "See {name}'s pick" button (expectStreakUp, tests/support/helpers/streak-up.ts lines 63-72)
    - `tests/e2e/daily/daily-streak-up.spec.ts:191`: the button closes it
    - `tests/e2e/daily/daily-streak-up.spec.ts:196`: a reload shows no +1 screen
  - `tests/e2e/daily/daily-streak-up.spec.ts:252` (e2e) [P0] the Partner page shows the new held without the +1, and Daily then plays it
    - `tests/e2e/daily/daily-streak-up.spec.ts:267`: the Partner card shows the new total
    - `tests/e2e/daily/daily-streak-up.spec.ts:268`: no +1 screen plays on the Partner page
    - `tests/e2e/daily/daily-streak-up.spec.ts:270`: the device's celebrated total is unchanged by the Partner page
    - `tests/e2e/daily/daily-streak-up.spec.ts:274`: opening Daily then plays it
  - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:157` (component) up: stores the new held at once and plays the overlay rolling to it
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:165`: the overlay shows as a full-screen dialog
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:167`: it shows the new total
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:168`: it shows "+1"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:169`: it says "You and Jessie both answered."
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:172`: it says "3 days in a row!"
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:174`: the new total is stored as celebrated
  - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:128` (component) first read: seeds the stored value from the streak and plays nothing
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:136`: the first streak seen is stored
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:138`: and no +1 screen shows
  - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:958` (component) Reduce Motion: the end state, with no motion element at all
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:967`: no moving element is drawn
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:968`: the new total shows at once
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:974`: the newest date's dot is already done
  - `tests/unit/services/dailyCelebrated.test.ts:198` (unit) two claims at once: exactly one plays
    - `tests/unit/services/dailyCelebrated.test.ts:207`: of three claims of the same new total made at once, exactly one plays
- **Gaps:**
  - Missing: The flame turning orange on the +1 screen: no test reads the ring or its flame (the daily-streak-up-ring element is referenced by no test).
  - Missing: The number rolling up from the old total: tests read only the final number (the component test titled "…plays the overlay rolling to it" asserts the new total at line 167, never the old number leaving), and the screenshots the e2e tests save are not compared with anything.
- **Considered and rejected:**
  - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:947` plays with motion components by default: Asserts only that at least one motion element exists (line 955); it does not show the flame turning orange or the number rolling up.
- **Recommendation:** (component) Given a device that celebrated 4 and a streak of 5, when Daily shows the +1 screen with motion on, then the ring holds a filled orange flame over the grey one and the number slot holds both the outgoing 4 and the incoming 5; and with Reduce Motion the ring holds only the filled orange flame.

---

#### DAILY-29 (P2): While the streak says a date is done but that date's reveal is not on screen yet (a push opened offline, a failed day load, yesterday's day still up past midnight), the +1 waits and plays once when the reveal arrives. For a day on screen with only your pick in that the streak marks done, Daily also hides "Your half is in", the Waiting card and the nudge prompt.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Each of the three waiting cases has a real-browser test that the +1 holds back, stores nothing and then plays once, and component tests assert the hidden sentence, Waiting card, Nudge button and prompt.
- **Stated behaviours:**
  - ✅ The +1 waits when a pushed streak is opened offline beside a day with only your pick
  - ✅ The +1 waits when the day's load failed beside a done streak
  - ✅ The +1 waits when yesterday's day is still on screen past midnight
  - ✅ It plays once when the reveal (or the right day) arrives, and not again on a reload
  - ✅ For a day on screen with only your pick that the streak marks done, Daily hides "Your half is in" and the Waiting card
  - ✅ It also hides the Nudge button and the nudge prompt
- **Tests:**
  - `tests/e2e/daily/daily-streak-up-waits.spec.ts:363` (e2e) [P0] a pushed streak opened offline plays no +1 beside the saved "Your pick", then once when the reveal loads
    - `tests/e2e/daily/daily-streak-up-waits.spec.ts:388`: offline with the pushed streak, no +1 or milestone shows, nothing is stored and no "Your half is in" or Waiting card shows (expectPlusOneWaits, lines 270-320)
    - `tests/e2e/daily/daily-streak-up-waits.spec.ts:396`: back online the +1 plays once over the reveal and a reload plays nothing (expectPlusOneOnce, lines 326-358)
  - `tests/e2e/daily/daily-streak-up-waits.spec.ts:399` (e2e) [P0] a done streak beside a day whose read failed plays no +1, then once when Retry loads the reveal
    - `tests/e2e/daily/daily-streak-up-waits.spec.ts:420`: the day's load error shows
    - `tests/e2e/daily/daily-streak-up-waits.spec.ts:421`: no +1 plays and nothing is stored while the day is missing
    - `tests/e2e/daily/daily-streak-up-waits.spec.ts:429`: after Retry the +1 plays once
  - `tests/e2e/daily/daily-streak-up-waits.spec.ts:432` (e2e) [P0] past midnight, a streak that marks yesterday done plays no +1 beside yesterday's saved "Your pick", then once beside today's question
    - `tests/e2e/daily/daily-streak-up-waits.spec.ts:542`: past midnight no +1 plays beside yesterday's day
    - `tests/e2e/daily/daily-streak-up-waits.spec.ts:550`: once today's day loads the +1 plays with Continue
    - `tests/e2e/daily/daily-streak-up-waits.spec.ts:562`: the new total is claimed
  - `src/components/DailyQuestion/__tests__/DailyQuestion.celebrationWaits.test.tsx:196` (component) the reveal then loads: the +1 plays once, over it, and the new held is stored
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebrationWaits.test.tsx:206`: the +1 shows the new total once the reveal loads
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebrationWaits.test.tsx:210`: one claim was made
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebrationWaits.test.tsx:219`: a second read plays nothing
  - `src/components/DailyQuestion/__tests__/DailyQuestion.celebrationWaits.test.tsx:449` (component) the streak then says the day is done while the day's read fails: all three go, and the reveal brings the both-answered page
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebrationWaits.test.tsx:460`: the sentence, the Waiting card, the Nudge button and the nudge sheet are all gone (lines 140-146)
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebrationWaits.test.tsx:461`: the chip is orange
  - `src/components/DailyQuestion/__tests__/DailyQuestion.celebrationWaits.test.tsx:476` (component) the nudge prompt, up after the own answer, goes once the streak says the partner answered
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebrationWaits.test.tsx:487`: the nudge prompt is up after the own answer
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebrationWaits.test.tsx:494`: it goes once the streak says the day is done

---

#### DAILY-30 (P2): Every 25 answered-together days, a milestone screen follows the +1: a flaming heart, the total, "You and {partner} have answered together on {total} days.", and "New badge unlocked" with four badges (25 to 100, then 125 to 200, and so on). It shows once per milestone per device, and if the +1 was cut short it shows by itself the next time Daily opens.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The milestone screen, its total, sentence, badges, once-only rule and the cut-short case are asserted in a real browser and in component tests, but the quoted "New badge unlocked" line is asserted nowhere.
- **Stated behaviours:**
  - ✅ Every 25 answered-together days a milestone screen follows the +1
  - ✅ It shows a flaming heart
  - ✅ It shows the total
  - ✅ It says "You and {partner} have answered together on {total} days."
  - ❌ It says "New badge unlocked"
  - ✅ It shows four badges: 25 to 100, then 125 to 200, and so on, with the reached ones marked
  - ✅ It shows once per milestone per device
  - ✅ If the +1 was cut short it shows by itself the next time Daily opens
- **Tests:**
  - `tests/e2e/daily/daily-streak-milestone.spec.ts:191` (e2e) [P0] the second picker sees the +1 then the milestone, and a reload shows neither
    - `tests/e2e/daily/daily-streak-milestone.spec.ts:202`: the +1 shows first at 25
    - `tests/e2e/daily/daily-streak-milestone.spec.ts:210`: its button opens the milestone screen with the total, the sentence and the 25 badge reached, 50/75/100 not (expectMilestone, lines 169-186)
    - `tests/e2e/daily/daily-streak-milestone.spec.ts:223`: a reload shows no milestone screen
    - `tests/e2e/daily/daily-streak-milestone.spec.ts:224`: the device has stored the milestone as shown
  - `tests/e2e/daily/daily-streak-milestone.spec.ts:258` (e2e) [P0] a reload during the +1: the milestone shows by itself, once
    - `tests/e2e/daily/daily-streak-milestone.spec.ts:269`: after a reload during the +1 the milestone shows by itself
    - `tests/e2e/daily/daily-streak-milestone.spec.ts:275`: a second reload shows nothing
  - `tests/e2e/daily/daily-streak-milestone.spec.ts:279` (e2e) [P0] leaving Daily during the +1: the milestone shows by itself on coming back, once
    - `tests/e2e/daily/daily-streak-milestone.spec.ts:299`: after leaving during the +1, coming back shows the milestone by itself
    - `tests/e2e/daily/daily-streak-milestone.spec.ts:310`: coming back again shows nothing
  - `src/components/DailyQuestion/__tests__/Milestone.test.tsx:15` (unit) %i milestones: the block %j, reached %j
    - `src/components/DailyQuestion/__tests__/Milestone.test.tsx:26`: the four badges are 25-100, then 125-200, then 225-300
    - `src/components/DailyQuestion/__tests__/Milestone.test.tsx:27`: the reached ones are marked
  - `src/components/DailyQuestion/__tests__/Milestone.test.tsx:60` (component) the big heart animates; the badges never do
    - `src/components/DailyQuestion/__tests__/Milestone.test.tsx:65`: the heart is drawn and animated
    - `src/components/DailyQuestion/__tests__/Milestone.test.tsx:67`: the badges are not animated
  - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:411` (component) a milestone: the +1 first, its button opens the milestone, Continue reveals the card
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:420`: the milestone is not up while the +1 is
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:426`: the +1's button opens the milestone dialog
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:429`: it shows the total
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:430`: it shows the sentence
    - `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:437`: Continue reveals the card
- **Gaps:**
  - Missing: The words "New badge unlocked" on the milestone screen: no test reads them (the text appears only in src/components/DailyQuestion/Milestone.tsx line 92).
- **Recommendation:** (component) Given a streak of 25 with one milestone, when the Milestone screen renders, then the text "New badge unlocked" shows above the four badges.

---

#### DAILY-31 (P1): When the second partner answers, the first gets a push "You both answered today's question" (unless switched off). In the iPhone app that push carries the new streak, kept only for the signed-in account, so the app opens on it before its own read; it is dropped if older than the saved streak and cleared at sign-out.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** The push, its wording, the off switch and the carried streak are proven against the local stack; the app-side take, the other-account case, the late-push drop and sign-out are proven with a stand-in for the shell plugin, and the native store's own keep rule only by a Mac script that CI does not run.
- **Stated behaviours:**
  - ✅ When the second partner answers, the first gets a push titled "You both answered today's question"; a first pick pushes nobody
  - ✅ No push when the receiver switched the both-answered push off
  - ✅ The push carries the new streak, as the server answers it to the receiving account
  - ✅ In the iPhone app the pushed streak is kept only for the signed-in account
  - ✅ The app opens on the pushed streak before its own read answers
  - ✅ A pushed streak older than the saved streak is dropped
  - ✅ The pushed streak is cleared at sign-out
- **Tests:**
  - `tests/api/push-daily-picks.spec.ts:58` (api) [P0] a first pick pushes nobody, a second pick says both answered in one wording, a switched-off kind records nothing, and a retry posts nothing
    - `tests/api/push-daily-picks.spec.ts:135`: a first pick records no push
    - `tests/api/push-daily-picks.spec.ts:148`: the second pick records one push for the first picker's device
    - `tests/api/push-daily-picks.spec.ts:151`: its payload is the "You both answered today's question" wording plus the streak the server answers that account
    - `tests/api/push-daily-picks.spec.ts:153`: the carried streak passes the app's own schema
    - `tests/api/push-daily-picks.spec.ts:173`: with the switch off the sender answers zero pushes
    - `tests/api/push-daily-picks.spec.ts:174`: and records none
  - `tests/e2e/daily/streak-pushed.spec.ts:173` (e2e) [P0] closed: the app opens with the orange fire on every frame, then shows the server's answer
    - `tests/e2e/daily/streak-pushed.spec.ts:198`: the dock flame is orange while the server read is still held
    - `tests/e2e/daily/streak-pushed.spec.ts:207`: every frame from the first with the dock is orange
    - `tests/e2e/daily/streak-pushed.spec.ts:213`: the saved copy is the pushed streak as given
    - `tests/e2e/daily/streak-pushed.spec.ts:232`: the server's own answer then replaces it
  - `tests/e2e/daily/streak-pushed.spec.ts:290` (e2e) [P0] another account's push shows nothing and leaves the saved copy as it was
    - `tests/e2e/daily/streak-pushed.spec.ts:317`: the saved streak, not the pushed one, is what shows
    - `tests/e2e/daily/streak-pushed.spec.ts:325`: no frame has a coloured flame
    - `tests/e2e/daily/streak-pushed.spec.ts:329`: the saved copy is unchanged
  - `tests/e2e/daily/streak-pushed.spec.ts:334` (e2e) [P0] logging out empties the store the push left its streak in
    - `tests/e2e/daily/streak-pushed.spec.ts:360`: a pushed streak was waiting before the log-out
    - `tests/e2e/daily/streak-pushed.spec.ts:370`: sign-out calls the store's clear
    - `tests/e2e/daily/streak-pushed.spec.ts:375`: nothing is left waiting
  - `tests/unit/services/pushedStreak.test.ts:182` (unit) drops a pushed streak dated before the saved copy (a push that arrived late)
    - `tests/unit/services/pushedStreak.test.ts:195`: the merge answers that nothing changed
    - `tests/unit/services/pushedStreak.test.ts:198`: the saved copy is unchanged
  - `scripts/pushed-streak/main.swift:101` (unit, not run by CI) save, right account: streak.json is the push's streak
    - `scripts/pushed-streak/main.swift:109`: signed out, it keeps nothing
    - `scripts/pushed-streak/main.swift:127`: a push for another account is not kept
    - `scripts/pushed-streak/main.swift:260`: clear removes the registered account
    - `scripts/pushed-streak/main.swift:261`: and the waiting streak

---

#### DAILY-32 (P1): A server job runs every 5 minutes. A linked person with a phone registered for pushes and a known time zone, who has not answered today, gets one "Time's running out!" push between 8:00 and 8:30 PM on their own clock.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** This is a server rule: the database tests assert the 5-minute schedule, every eligibility condition with an allowed and a refused case, the window edges and the once-per-date limit, and an API test asserts the push wording.
- **Stated behaviours:**
  - ✅ A server job runs every 5 minutes
  - ✅ Only a person linked both ways gets the reminder
  - ✅ Only a person with a phone registered for pushes gets it
  - ✅ Only a person with a known time zone gets it
  - ✅ Only a person who has not answered today gets it
  - ✅ They get one push for the date: a repeat adds none
  - ✅ The push is titled "Time's running out!"
  - ✅ It is queued between 8:00 and 8:30 PM on their own clock, and at no other time
- **Tests:**
  - `supabase/tests/database/48_daily_reminders.sql:154` (api) DAILY-REM-011: each job has one row, active, on this database, with its schedule and command
    - `supabase/tests/database/48_daily_reminders.sql:202`: DAILY-REM-047: a person at their own 20:10 gets a reminder for their date
    - `supabase/tests/database/48_daily_reminders.sql:252`: DAILY-REM-019: 07:59:59, 08:00, 08:29:59, 08:30, 19:59:59 and 20:30:00 queue nothing
    - `supabase/tests/database/48_daily_reminders.sql:261`: DAILY-REM-020: 20:00:00 queues the reminder
    - `supabase/tests/database/48_daily_reminders.sql:287`: DAILY-REM-025: a repeat at the same instant adds no row
    - `supabase/tests/database/48_daily_reminders.sql:305`: DAILY-REM-054: the one who picked gets none and the partner who has not does
    - `supabase/tests/database/48_daily_reminders.sql:399`: DAILY-REM-035: no device, no reminder
    - `supabase/tests/database/48_daily_reminders.sql:401`: DAILY-REM-037: no stored zone, no reminder
    - `supabase/tests/database/48_daily_reminders.sql:403`: DAILY-REM-039: unlinked, no reminder
    - `supabase/tests/database/48_daily_reminders.sql:404`: DAILY-REM-040: linked one way only, no reminder for either
  - `tests/api/push-daily-reminders.spec.ts:81` (api) [P0] the 8 PM reminder is queued on the pair's own clock, once, only for whoever has not picked, and recorded for the right devices
    - `tests/api/push-daily-reminders.spec.ts:107`: the 08:25 tick inserts nothing
    - `tests/api/push-daily-reminders.spec.ts:123`: the 20:25 tick inserts one reminder
    - `tests/api/push-daily-reminders.spec.ts:125`: it is for the partner who has not picked
    - `tests/api/push-daily-reminders.spec.ts:131`: it is recorded for that person's devices
    - `tests/api/push-daily-reminders.spec.ts:133`: the push is titled "Time's running out!"
    - `tests/api/push-daily-reminders.spec.ts:146`: a repeat tick inserts nothing
    - `tests/api/push-daily-reminders.spec.ts:147`: and records no further push

---

#### DAILY-33 (P1): With a partner linked, the Partner page shows their name and a streak card (total "days answered together", "N in a row", week row, "Next milestone: X days · Y to go"). "Loading your streak..." shows only when nothing is saved, and an error with Retry (online only) only when the read failed with nothing to show.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A two-browser test asserts the name and every part of the card, a first-frame test proves the loading block never shows over a saved streak, and component and offline tests cover the loading, error and Retry states.
- **Stated behaviours:**
  - ✅ With a partner linked, the Partner page shows their name
  - ✅ It shows a streak card with the total "days answered together", "N in a row" and the week row
  - ✅ The card shows "Next milestone: X days · Y to go"
  - ✅ "Loading your streak..." shows when nothing is saved
  - ✅ "Loading your streak..." never shows when a streak is saved
  - ✅ An error with Retry shows when the read failed with nothing to show, online
  - ✅ Offline the error has no Retry
  - ✅ No error shows when a failed read leaves a card on screen
- **Tests:**
  - `tests/e2e/partner/partner-streak.spec.ts:181` (e2e) [P0] both partners pick on Daily, and each Partner page shows one day answered together
    - `tests/e2e/partner/partner-streak.spec.ts:269`: the card shows the total
    - `tests/e2e/partner/partner-streak.spec.ts:270`: with "day answered together"
    - `tests/e2e/partner/partner-streak.spec.ts:272`: the run number
    - `tests/e2e/partner/partner-streak.spec.ts:273`: with "in a row"
    - `tests/e2e/partner/partner-streak.spec.ts:276`: a seven-slot week row
    - `tests/e2e/partner/partner-streak.spec.ts:284`: "Next milestone: 25 days · 24 to go"
    - `tests/e2e/partner/partner-streak.spec.ts:288`: the page's heading (the partner's name) is visible
  - `src/components/PartnerView/__tests__/PartnerView.test.tsx:140` (component) a partner and a null streak with nothing loading or failed: the loading block, not the name alone
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:144`: the partner's name is the heading
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:145`: the block reads "Loading your streak..."
  - `tests/e2e/navigation/views-first-frame.spec.ts:198` (e2e) [P0] ${name}: ${way}
    - `tests/e2e/navigation/views-first-frame.spec.ts:238`: the Partner page shows the saved partner's name
    - `tests/e2e/navigation/views-first-frame.spec.ts:243`: with a saved streak, no frame of the Partner page draws the streak loading block (forbidden list, line 113), on a tap online, a tap offline and a reload
  - `src/components/PartnerView/__tests__/PartnerView.test.tsx:207` (component) offers Retry on the streak error online, which reads the streak again
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:212`: the error text shows
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:215`: Retry is offered
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:217`: Retry reads the streak again
  - `src/components/PartnerView/__tests__/PartnerView.test.tsx:220` (component) offers no Retry on the streak error offline
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:227`: the error shows offline
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:228`: with no Retry
  - `tests/e2e/partner/partner-streak-offline.spec.ts:84` (e2e) [P1] a failed streak read leaves the card on screen
    - `tests/e2e/partner/partner-streak-offline.spec.ts:108`: the card stays after a failed read
    - `tests/e2e/partner/partner-streak-offline.spec.ts:110`: and no error replaces it

---

#### DAILY-34 (P2): Under the streak, a "Past questions" card lists the three newest questions both answered, each with the two picks (yours first) and Same or Different, plus "See all". The card is hidden when there are none, and the page updates live when the partner picks or a link is accepted.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A two-browser test shows the three rows, the picks, the marks and the live update on the partner's pick; component tests cover See all and the hidden state, and the link-accepted update is shown for the accepting side in a browser and for the other side through the listener.
- **Stated behaviours:**
  - ✅ Under the streak, a "Past questions" card lists the three newest questions both answered
  - ✅ Each row shows the two picks, yours first
  - ✅ Each row is marked Same or Different
  - ✅ The card has "See all", which opens the full page
  - ✅ The card is hidden when there are none
  - ✅ The page updates live when the partner picks
  - ✅ The page updates live when a link is accepted
- **Tests:**
  - `tests/e2e/partner/partner-past-questions.spec.ts:46` (e2e) [P0] lists the three newest finished days, and today joins the top once the partner picks
    - `tests/e2e/partner/partner-past-questions.spec.ts:103`: the card shows three rows
    - `tests/e2e/partner/partner-past-questions.spec.ts:106`: the newest finished days, in order
    - `tests/e2e/partner/partner-past-questions.spec.ts:109`: each with both picks
    - `tests/e2e/partner/partner-past-questions.spec.ts:113`: marked Same
    - `tests/e2e/partner/partner-past-questions.spec.ts:152`: with no reload, today's question joins the top once the partner picks
    - `tests/e2e/partner/partner-past-questions.spec.ts:155`: own pick first, then the partner's
    - `tests/e2e/partner/partner-past-questions.spec.ts:159`: marked Different
  - `src/components/PartnerView/__tests__/PastQuestionsCard.test.tsx:39` (component) opens the history page from See all
    - `src/components/PartnerView/__tests__/PastQuestionsCard.test.tsx:45`: the control reads "See all"
    - `src/components/PartnerView/__tests__/PastQuestionsCard.test.tsx:49`: it opens the history page
  - `src/components/PartnerView/__tests__/PastQuestionsCard.test.tsx:58` (component) shows my option, then the partner option, with a dot between
    - `src/components/PartnerView/__tests__/PastQuestionsCard.test.tsx:61`: the picks read "Tea · Coffee": mine, then the partner's
  - `src/components/PartnerView/__tests__/PastQuestionsCard.test.tsx:103` (component) renders no section for %j
    - `src/components/PartnerView/__tests__/PastQuestionsCard.test.tsx:106`: no card is drawn for an empty list or a list with no finished day
  - `tests/e2e/partner/partner-connect.spec.ts:282` (e2e) [P0] A sends B a request, B accepts, and each sees the other as partner with no reload
    - `tests/e2e/partner/partner-connect.spec.ts:383`: after accepting, the acceptor's Partner page shows the partner's name with no reload
    - `tests/e2e/partner/partner-connect.spec.ts:384`: the connect card is gone
    - `tests/e2e/partner/partner-connect.spec.ts:386`: the new couple's streak card shows
  - `src/components/PartnerView/__tests__/PartnerView.listener.test.tsx:86` (component) partner_linked re-reads the streak, the partner and the pending requests
    - `src/components/PartnerView/__tests__/PartnerView.listener.test.tsx:91`: a partner_linked signal re-reads the streak
    - `src/components/PartnerView/__tests__/PartnerView.listener.test.tsx:92`: and the partner
    - `src/components/PartnerView/__tests__/PartnerView.listener.test.tsx:93`: and the pending requests

---

#### DAILY-35 (P1): The Past questions page lists every question both answered, newest first, with its date, "You: …", "{Partner}: …" and Same or Different, under "Same pick on X of your Y days"; it loads 30 at a time as you near the end. The server returns only days both answered, and only the current couple's.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A real-browser test asserts the list, its order, the summary and the 30-at-a-time paging; component tests add the date and the partner line, and the database tests assert the both-answered and own-couple rules with allowed and refused cases.
- **Stated behaviours:**
  - ✅ The Past questions page lists every question both answered, newest first
  - ✅ Each row shows its date
  - ✅ Each row shows "You: …"
  - ✅ Each row shows "{Partner}: …"
  - ✅ Each row is marked Same or Different
  - ✅ The list sits under "Same pick on X of your Y days"
  - ✅ It loads 30 at a time as you near the end
  - ✅ The server returns only days both answered
  - ✅ The server returns only the current couple's days
  - ✅ The server returns 30 per page, newest first
- **Tests:**
  - `tests/e2e/partner/partner-history.spec.ts:53` (e2e) [P0] See all opens every past question, newest first, 30 at a time
    - `tests/e2e/partner/partner-history.spec.ts:78`: the summary reads "Same pick on 35 of your 35 days"
    - `tests/e2e/partner/partner-history.spec.ts:84`: the first 30 rows show
    - `tests/e2e/partner/partner-history.spec.ts:87`: in newest-first order
    - `tests/e2e/partner/partner-history.spec.ts:91`: each with "You: …"
    - `tests/e2e/partner/partner-history.spec.ts:94`: and its Same mark
    - `tests/e2e/partner/partner-history.spec.ts:98`: scrolling to the end loads all 35
  - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:162` (component) shows a row per day, in the order given, with the question and both picks
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:175`: the row shows "You: Tea"
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:176`: and "Jessie: Coffee"
  - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:223` (component) formats the date with weekday, month and day, and the year outside this one
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:230`: a row shows its date as "Wed, Nov 4"
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:231`: with the year for another year
  - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:191` (component) marks Same with a check from the server flag, Different with the word alone
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:198`: a matching day reads "Same"
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:201`: a differing day reads "Different"
  - `supabase/tests/database/46_daily_history.sql:165` (api) HISTORY-007: 35 done days: the first page holds 30
    - `supabase/tests/database/46_daily_history.sql:175`: HISTORY-009: every listed day is answered by both
    - `supabase/tests/database/46_daily_history.sql:180`: HISTORY-010: newest first with no gap
    - `supabase/tests/database/46_daily_history.sql:192`: HISTORY-012: the next page holds the remaining 5
    - `supabase/tests/database/46_daily_history.sql:241`: HISTORY-018: a day only the partner answered is not listed
    - `supabase/tests/database/46_daily_history.sql:250`: HISTORY-020: a day only the caller answered is not listed
    - `supabase/tests/database/46_daily_history.sql:274`: HISTORY-023: no other pair's day is in the answer
    - `supabase/tests/database/46_daily_history.sql:301`: HISTORY-026: relinked to someone else, none of the old pair's days is returned

---

#### DAILY-36 (P1): Saved past questions show at once and offline. "Loading your past questions..." shows only with nothing saved, "No past questions yet" when there are none, and a failed read shows the reason with Retry (online only); after a full first page loads online, the rest of the history is quietly saved for offline.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** First-frame and offline tests in a real browser prove the saved days show at once and offline and that the background fill saves the whole history; component tests assert the loading, empty and failed states with Retry online only.
- **Stated behaviours:**
  - ✅ Saved past questions show at once, on every frame, on the card and on the page
  - ✅ Saved past questions show offline
  - ✅ "Loading your past questions..." shows with nothing saved
  - ✅ The loading card does not show when days are saved
  - ✅ "No past questions yet" shows when there are none
  - ✅ A failed read shows the reason
  - ✅ Retry is offered online and reads again
  - ✅ No Retry is offered offline
  - ✅ After a full first page loads online, the rest of the history is quietly saved for offline
- **Tests:**
  - `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:186` (e2e) [P0] ${way}, history read ${mode}
    - `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:221`: the three saved days show with no loading card while the server read is held or aborted (expectThreeRows, lines 140-145)
    - `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:227`: every frame after a dock tap, See all or a reload shows the saved days
  - `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:295` (e2e) [P1] with nothing saved the page shows the loading card until the server answers
    - `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:309`: the loading card shows with nothing saved
    - `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:310`: and no rows
    - `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:314`: it goes once the server answers
  - `tests/e2e/partner/partner-past-questions-offline.spec.ts:91` (e2e) [P1] the card and See all show 3 saved days after a reload with no answer, offline
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:131`: offline, the card shows the 3 saved rows
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:142`: and See all shows them
  - `tests/e2e/partner/partner-past-questions-offline.spec.ts:199` (e2e) [P1] 65 days with See all never scrolled are all saved by the background fill and show after a reload with no answer, offline
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:220`: all 65 days are saved though only the first 30 were loaded
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:223`: no row was added to the screen meanwhile
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:242`: offline after a reload all 65 rows show
  - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:364` (component) offers Retry above an empty list online, which reads the first page again
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:368`: the error shows
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:372`: Retry is enabled
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:375`: Retry reads the first page again
  - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:402` (component) shows "No past questions yet" when the read found none, and no loading block or error
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:405`: the empty line reads "No past questions yet"
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:407`: with no loading block
    - `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:408`: and no error

---

#### DAILY-37 (P2): The Past questions page has its own back arrow and keeps Partner lit in the dock. Back returns to Partner even after a reload on the page, a reload reopens it, and with no partner it redirects to the connect screen.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Real-browser tests assert the back arrow, the lit dock button, Back after a reload and the reload itself; the no-partner redirect to the connect screen is asserted in component tests.
- **Stated behaviours:**
  - ✅ The Past questions page has its own back arrow (and no app header)
  - ✅ It keeps Partner lit in the dock
  - ✅ Back returns to Partner
  - ✅ Back returns to Partner even after a reload on the page, without leaving the app
  - ✅ A reload reopens the page
  - ✅ With no partner it redirects to the connect screen
- **Tests:**
  - `tests/e2e/partner/partner-history.spec.ts:53` (e2e) [P0] See all opens every past question, newest first, 30 at a time
    - `tests/e2e/partner/partner-history.spec.ts:73`: See all opens /partner/history
    - `tests/e2e/partner/partner-history.spec.ts:76`: the app header is gone
    - `tests/e2e/partner/partner-history.spec.ts:77`: the dock lights Partner
  - `tests/e2e/partner/partner-history.spec.ts:105` (e2e) [P0] the back arrow and the browser back both return to the Partner page
    - `tests/e2e/partner/partner-history.spec.ts:123`: the page's own back arrow returns to /partner
    - `tests/e2e/partner/partner-history.spec.ts:124`: where the streak card shows
    - `tests/e2e/partner/partner-history.spec.ts:132`: the browser back does the same
  - `tests/e2e/partner/partner-history.spec.ts:137` (e2e) [P1] a reload on the history page keeps it, and its arrow lands on /partner without leaving the app
    - `tests/e2e/partner/partner-history.spec.ts:150`: a fresh load of /partner/history shows the page
    - `tests/e2e/partner/partner-history.spec.ts:151`: with its rows
    - `tests/e2e/partner/partner-history.spec.ts:160`: its arrow lands on /partner
    - `tests/e2e/partner/partner-history.spec.ts:162`: without adding or leaving a history entry
  - `tests/e2e/partner/partner-history.spec.ts:166` (e2e) [P1] in the ${form} form the dock lights Partner on the history page
    - `tests/e2e/partner/partner-history.spec.ts:190`: the dock lights Partner in both dock forms
    - `tests/e2e/partner/partner-history.spec.ts:191`: the back arrow is visible
  - `src/components/PartnerView/__tests__/PartnerView.test.tsx:412` (component) no partner confirmed on an entry the app created: goes back, so no /partner entry is doubled
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:421`: with no partner the page goes back
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:423`: the Partner top page is shown
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:424`: with the connect card
  - `src/components/PartnerView/__tests__/PartnerView.test.tsx:428` (component) no partner confirmed on a fresh-load entry: replaces it with /partner
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:439`: on a fresh load the entry becomes /partner
    - `src/components/PartnerView/__tests__/PartnerView.test.tsx:441`: and the Partner top page is shown

---

#### DAILY-38 (P2): A Love Notes reply box for an earlier day, or a bell line about an earlier answer, opens Past questions scrolled to that day. The page loads older pages until the day is found and otherwise stays at the top.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Real-browser tests cover both ways in (the reply box and the bell line), the loading of older pages until the day is found, and the stay-at-top case when the day cannot be found.
- **Stated behaviours:**
  - ✅ A Love Notes reply box for an earlier day opens Past questions scrolled to that day
  - ✅ A bell line about an earlier answer opens Past questions scrolled to that day
  - ✅ The page loads older pages until the day is found
  - ✅ Otherwise it stays at the top
- **Tests:**
  - `tests/e2e/notes/love-notes-reply-open.spec.ts:188` (e2e) [P0] an earlier day's box inside the first page opens Past questions at its row, and Back shows Love Notes
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:196`: the box opens /partner/history
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:199`: that day's row is in the viewport
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:200`: the page scrolled down to it
  - `tests/e2e/notes/love-notes-reply-open.spec.ts:207` (e2e) [P0] a box older than the first 30 days loads more days until its row is on screen
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:218`: the older day's row is in the viewport
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:219`: more than the first 30 rows were loaded
  - `tests/e2e/notes/love-notes-reply-open.spec.ts:270` (e2e) [P1] offline, a day that is not saved opens Past questions at its top
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:298`: the day's row is not on the page
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:300`: the scroll target was given up
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:303`: the page is at the top
  - `tests/e2e/daily/daily-late-answer.spec.ts:127` (e2e) [P0] 12.4-E2E-001 the partner answers an earlier day: its line arrives live, a tap opens Past questions at that day and reads both late lines
    - `tests/e2e/daily/daily-late-answer.spec.ts:222`: a tap on the earlier day's bell line opens /partner/history
    - `tests/e2e/daily/daily-late-answer.spec.ts:224`: that day's row is visible
    - `tests/e2e/daily/daily-late-answer.spec.ts:225`: and in the viewport
  - `tests/e2e/daily/daily-late-answer.spec.ts:334` (e2e) [P1] 12.4-E2E-003 a both-answered line for an earlier day names its weekday, and a tap opens Past questions at that day
    - `tests/e2e/daily/daily-late-answer.spec.ts:377`: the both-answered line for an earlier day opens /partner/history
    - `tests/e2e/daily/daily-late-answer.spec.ts:380`: with that day's row in the viewport

---

#### DAILY-39 (P0): Sign-out clears the day, streak and past questions from the screen and deletes their saved copies; only unsent picks stay. If the partner changes within a session, the old couple's day, streak and past questions are cleared at once and items saved with the old partner are not shown.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Store tests assert the sign-out reset, the deleted copies and the kept pick queue, and the partner-change clearing; real-browser relink tests show nothing saved with the old partner is displayed. The saved-days copy has no sign-out test of its own: it rests on the test that sign-out deletes the account's copies (streak) plus the test that the delete removes every kind of the account.
- **Stated behaviours:**
  - ✅ Sign-out clears the day, the streak and the past questions from the app state the screen shows
  - ✅ Sign-out deletes the account's saved streak copy and leaves another account's
  - ✅ Sign-out deletes the account's saved days copy (the day and the past questions)
  - ✅ Only unsent picks stay on the device
  - ✅ If the partner changes within a session, the old couple's day is cleared at once
  - ✅ The old couple's streak is cleared at once
  - ✅ The old couple's past questions are cleared at once
  - ✅ Items saved with the old partner are not shown
- **Tests:**
  - `tests/unit/stores/signOutClearsAccountState.test.ts:596` (unit) %s resets every account field
    - `tests/unit/stores/signOutClearsAccountState.test.ts:619`: sign-out resets every listed account field, the day, the streak and the past questions among them (the list at lines 118-135)
  - `tests/unit/stores/coupleStreakSlice.test.ts:641` (unit) sign-out deletes the outgoing account's copy and keeps another account's
    - `tests/unit/stores/coupleStreakSlice.test.ts:647`: sign-out deletes the outgoing account's saved streak
    - `tests/unit/stores/coupleStreakSlice.test.ts:648`: another account's saved streak stays
  - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:832` (unit) keeps the rows on disk and clears the view's copy
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:840`: sign-out clears the screen's list of queued picks
    - `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:841`: the unsent pick stays on the device
  - `tests/unit/stores/dailyQuestionSlice.partner.test.ts:253` (unit) a new partner clears the shown day and its error, and reads the day again
    - `tests/unit/stores/dailyQuestionSlice.partner.test.ts:259`: a partner change clears the shown day at once
    - `tests/unit/stores/dailyQuestionSlice.partner.test.ts:260`: and its error
    - `tests/unit/stores/dailyQuestionSlice.partner.test.ts:262`: a read for the new partner starts
  - `tests/e2e/partner/partner-past-questions-offline.spec.ts:288` (e2e) [P1] an old pairing's days stay saved but neither Daily nor Past questions shows them
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:339`: after the relink the Past questions card is gone
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:385`: offline, Partner shows no card of the old pairing
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:387`: and none of its questions
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:395`: Daily shows none of the old pairing's questions
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:399`: though the copy still holds them
  - `tests/e2e/partner/partner-past-questions-offline.spec.ts:402` (e2e) [P1] after a relink, a reload whose reads fail shows C's name and none of A and B's streak or questions
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:475`: the old pairing's saved streak is not shown
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:476`: nor its past questions card
    - `tests/e2e/partner/partner-past-questions-offline.spec.ts:478`: nor any of its question texts

---

#### DAILY-40 (P0): App users have no direct access to the stored questions, days, picks, nudges or reminders. Every read and write goes through server functions open only to signed-in accounts, which work out the couple from the signed-in account, so nobody can read or write another couple's days.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** This is a server rule and the database tests assert both sides: no table privilege for app users, functions open to signed-in accounts and closed to others, and reads and writes on another couple's day refused while the couple's own succeed.
- **Stated behaviours:**
  - ✅ App users have no direct access to the stored questions, days or picks
  - ✅ App users have no direct access to the stored nudges or reminders
  - ✅ The read and write functions are open to signed-in accounts
  - ✅ They are closed to signed-out callers
  - ✅ The internal functions that take an account as an argument cannot be called by app users
  - ✅ The functions work out the couple from the signed-in account: both partners get the same day
  - ✅ Nobody can read another couple's days
  - ✅ Nobody can write another couple's days
- **Tests:**
  - `supabase/tests/database/40_daily_question_gate.sql:148` (api) DAILY-008: anon and authenticated hold no privilege on any daily table, SELECT included
    - `supabase/tests/database/40_daily_question_gate.sql:181`: DAILY-012: the eight internal functions are executable by neither role
    - `supabase/tests/database/40_daily_question_gate.sql:208`: DAILY-014: the client functions are executable by a signed-in account
    - `supabase/tests/database/40_daily_question_gate.sql:219`: DAILY-015: and not by a signed-out caller
    - `supabase/tests/database/40_daily_question_gate.sql:315`: DAILY-030: get_daily_day refuses a caller with no account
    - `supabase/tests/database/40_daily_question_gate.sql:383`: DAILY-034: both partners get an ok answer
    - `supabase/tests/database/40_daily_question_gate.sql:388`: DAILY-035: and the same day
    - `supabase/tests/database/40_daily_question_gate.sql:601`: DAILY-052: a partnered outsider cannot pick on another couple's day
    - `supabase/tests/database/40_daily_question_gate.sql:613`: DAILY-107: an unlinked user cannot read another couple's day by id
    - `supabase/tests/database/40_daily_question_gate.sql:620`: DAILY-108: a partnered outsider cannot read another couple's day by id
  - `supabase/tests/database/47_daily_pushes.sql:120` (api) DAILY-PUSH-010: anon and authenticated hold no privilege on either table
    - `supabase/tests/database/47_daily_pushes.sql:146`: DAILY-PUSH-013: a signed-in user cannot read daily_nudges
    - `supabase/tests/database/47_daily_pushes.sql:150`: DAILY-PUSH-014: a signed-in user cannot read daily_reminders
  - `supabase/tests/database/50_daily_nudges.sql:441` (api) DAILY-NUDGE-054: a partnered caller outside the pair gets P0002, even at a valid instant
    - `supabase/tests/database/50_daily_nudges.sql:617`: DAILY-NUDGE-084: send_daily_nudge refuses a caller with no account
  - `supabase/tests/database/46_daily_history.sql:274` (api) HISTORY-023: and none of the other pair's days is in the big pair's answer
    - `supabase/tests/database/46_daily_history.sql:301`: HISTORY-026: relinked to someone else, the caller reads none of the old pair's days
  - `supabase/tests/database/45_couple_streak.sql:179` (api) STREAK-009: a signed-in caller cannot call couple_streak directly
    - `supabase/tests/database/45_couple_streak.sql:163`: STREAK-007: get_couple_streak is open to signed-in accounts and not to signed-out callers

### Love Notes

#### NOTES-01 (P1): Opening Love Notes shows the thread saved on the phone, plus any notes still waiting to be sent, straight away. The newest 50 notes from the server then replace it, and the list opens at the newest note.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A browser test measures every frame from the dock tap and from a reload with the saved thread and an unsent note in place, and store tests show the server page (50 notes) replacing the copy; a component test pins the open-at-newest setting.
- **Stated behaviours:**
  - ✅ Opening Love Notes shows the thread saved on the phone straight away, with no spinner, empty list or fade first
  - ✅ Notes still waiting to be sent show with the saved thread straight away
  - ✅ The server's page then replaces the saved thread
  - ✅ That page is the newest 50 notes, not the whole thread
  - ✅ The list opens at the newest note
- **Tests:**
  - `tests/e2e/notes/love-notes-first-frame.spec.ts:167` (e2e) [P0] the dock, the first time since the page loaded
    - `tests/e2e/notes/love-notes-first-frame.spec.ts:180`: With a saved copy on the device, every frame from the dock tap is Love Notes with its notes drawn (no spinner, loading screen or fade), and the first frame shows the newest note
  - `tests/e2e/notes/love-notes-first-frame.spec.ts:252` (e2e) [P0] a reload online with an unsent note
    - `tests/e2e/notes/love-notes-first-frame.spec.ts:270`: A note whose send was refused shows "Waiting to send"
    - `tests/e2e/notes/love-notes-first-frame.spec.ts:278`: After a reload the unsent note is in the first frame, at the newest end, with the rest of the thread
    - `tests/e2e/notes/love-notes-first-frame.spec.ts:283`: It still reads "Waiting to send" after the reload
  - `tests/e2e/notes/love-notes-first-frame.spec.ts:383` (e2e) [P1] opened by ${way}: notes scrolled into view and an older page never fade in
    - `tests/e2e/notes/love-notes-first-frame.spec.ts:392`: In a 60-note thread the oldest note is not loaded when the thread opens: only the newest page came from the server
  - `tests/unit/stores/notesSlice.localCopy.test.ts:121` (unit) online start: the copy shows first, then the server list replaces it and is saved
    - `tests/unit/stores/notesSlice.localCopy.test.ts:130`: The saved copy is in the thread before the server has answered
    - `tests/unit/stores/notesSlice.localCopy.test.ts:134`: The server list then replaces it
  - `tests/unit/stores/notesSlice.localCopy.test.ts:435` (unit) a merge over a thread shown from the copy does not keep the copy's hasMore guess
    - `tests/unit/stores/notesSlice.localCopy.test.ts:458`: A default refresh of a 103-note thread brings exactly the newest 50 (2 kept older notes + 50 = 52)
  - `src/components/love-notes/__tests__/MessageList.openAtEnd.test.tsx:63` (component) opens at the last note, its bottom edge in view
    - `src/components/love-notes/__tests__/MessageList.openAtEnd.test.tsx:66`: The list is told to open at its last note, aligned to the end

---

#### NOTES-02 (P2): A spinner shows only when nothing is saved yet, and an empty thread says "No messages to show". If loading fails or the phone is offline, notes on screen stay with no error banner; an empty thread shows the reason in a banner with a Dismiss button.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The spinner, the empty text, the kept notes with no banner (failed read and offline) and the banner with its reason are all asserted. The Dismiss button is never asserted to exist or to work.
- **Stated behaviours:**
  - ✅ A spinner shows while the first load runs and nothing is on screen
  - ✅ No spinner shows when a saved thread is on the device
  - ✅ An empty thread says "No messages to show"
  - ✅ A failed load keeps the notes on screen and raises no error banner
  - ✅ Offline, the notes on screen stay with no error banner
  - ✅ With nothing saved, a failed or offline load puts the reason in the banner
  - ❌ The banner has a Dismiss button that clears it
- **Tests:**
  - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:424` (component) shows the empty screen for a thread with no notes, and the spinner while the first load runs
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:427`: An empty thread that is not loading shows "No messages to show"
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:428`: and no spinner
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:433`: While the first load runs the empty text is gone
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:434`: and the spinner shows
  - `tests/e2e/notes/love-notes-first-frame.spec.ts:167` (e2e) [P0] the dock, the first time since the page loaded
    - `tests/e2e/notes/love-notes-first-frame.spec.ts:180`: With a saved thread no frame after the tap has a spinner or loading screen
  - `tests/e2e/notes/love-notes-first-frame.spec.ts:286` (e2e) [P0] a reload with the thread's reads aborted, then offline
    - `tests/e2e/notes/love-notes-first-frame.spec.ts:310`: After the thread read failed the saved notes show and there is no error banner
    - `tests/e2e/notes/love-notes-first-frame.spec.ts:315`: Offline the saved note is still visible
    - `tests/e2e/notes/love-notes-first-frame.spec.ts:316`: and there is still no error banner
  - `tests/e2e/offline/love-notes-offline-copy.spec.ts:71` (e2e) [P1] a thread loaded online is listed offline after a reload, image included
    - `tests/e2e/offline/love-notes-offline-copy.spec.ts:132`: The saved note is listed after a reload with no server answer, offline
    - `tests/e2e/offline/love-notes-offline-copy.spec.ts:144`: No Dismiss button (no banner) covers the saved thread
  - `tests/unit/stores/notesSlice.offlineQueue.test.ts:687` (unit) a thread load with nothing saved shows the offline reason
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:695`: With nothing saved, an offline load sets the error to "You are offline. Love notes need a connection to load."
  - `tests/unit/stores/notesSlice.localCopy.test.ts:180` (unit) a failed page read keeps the copy and the state
    - `tests/unit/stores/notesSlice.localCopy.test.ts:187`: A failed read leaves the notes in the thread
    - `tests/unit/stores/notesSlice.localCopy.test.ts:189`: and sets no error
  - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:236` (component) announces the error banner as an alert
    - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:243`: The screen shows the load error text in its banner (role alert)
- **Gaps:**
  - Missing: No test finds the Dismiss button in the banner or taps it and sees the banner go: the only two mentions check that it is absent (offline-copy:144) or that its word is not read out as part of the alert (realtimeStatus:245).
- **Considered and rejected:**
  - `tests/e2e/notes/love-notes.spec.ts:30` [P0] 4.2-E2E-001 should display love notes view: Line 46 accepts either the list or the "No messages to show" heading, so it proves neither the empty text nor the spinner rule.
- **Recommendation:** (component) Given the Love Notes screen with an empty thread and a load error, when it renders, then the banner shows the reason and a button named Dismiss; and when Dismiss is tapped, then clearError is called and the banner is gone.

---

#### NOTES-03 (P2): With no partner linked, the thread shows "Partner not configured". When a partner is linked while the chat is open, the thread loads and the partner's name appears without reopening the screen.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A two-browser test starts unlinked on Love Notes, sees the banner, links from the other browser and sees the thread load and the name appear with no reload; hook and component tests cover the same two triggers.
- **Stated behaviours:**
  - ✅ With no partner linked the thread shows "Partner not configured"
  - ✅ When a partner is linked while the chat is open, the thread loads without reopening the screen
  - ✅ The partner's name appears without reopening the screen
- **Tests:**
  - `tests/e2e/partner/partner-connect.spec.ts:282` (e2e) [P0] A sends B a request, B accepts, and each sees the other as partner with no reload
    - `tests/e2e/partner/partner-connect.spec.ts:194`: Unlinked, the Love Notes banner reads "Partner not configured" (helper waitOnNotesUnlinked, called at line 345)
    - `tests/e2e/partner/partner-connect.spec.ts:397`: After B accepts, A's thread read answers 200 on the page that was never reloaded
    - `tests/e2e/partner/partner-connect.spec.ts:398`: The "Partner not configured" banner is gone
    - `tests/e2e/partner/partner-connect.spec.ts:399`: The partner row now carries B's name
  - `tests/e2e/partner/partner-connect.spec.ts:402` (e2e) [P0] after B accepts, a love note reaches each side live, on a thread A joined unlinked
    - `tests/e2e/partner/partner-connect.spec.ts:429`: A thread joined unlinked reads the thread once the link lands
  - `src/hooks/__tests__/useLoveNotes.partnerLink.test.ts:47` (unit) loads the thread once a partner arrives over "Partner not configured"
    - `src/hooks/__tests__/useLoveNotes.partnerLink.test.ts:57`: The hook fetches the thread again when a partner appears after the unlinked error
  - `src/components/love-notes/__tests__/OwnDisplayName.test.tsx:236` (component) re-reads the partner name when the store learns of a partner
    - `src/components/love-notes/__tests__/OwnDisplayName.test.tsx:247`: The screen swaps the fallback "Partner" for the partner's name once the store learns of the link
  - `tests/unit/stores/notesSlice.localCopy.test.ts:192` (unit) an unlinked account keeps today's "Partner not configured" error and the copy
    - `tests/unit/stores/notesSlice.localCopy.test.ts:199`: An unlinked lookup sets the error to "Partner not configured"

---

#### NOTES-04 (P2): Scrolling to within 10 notes of the top loads the next 50 older notes with a spinner and keeps the reader's place; when all are loaded it says "This is the beginning of your love story". Offline nothing is asked for and no error shows; a failed older load is tried again after scrolling away and back.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests pin the 10-row trigger, the spinner, the beginning line, the offline silence and the retry after scrolling away; a store test pins the page of 50 and a browser test measures that the reader's note does not move.
- **Stated behaviours:**
  - ✅ Scrolling to within 10 notes of the top asks for the older page, and not from 11
  - ✅ The older page is the next 50 notes
  - ✅ A spinner shows above the notes while the older page loads
  - ✅ The reader's place is kept when the older page lands
  - ✅ When every note is loaded it says "This is the beginning of your love story"
  - ✅ Offline nothing is asked for
  - ✅ Offline no error shows
  - ✅ A failed older load is tried again after scrolling away and back, not before
- **Tests:**
  - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:150` (component) asks for the older page from within 10 rows of the top, not from 11
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:155`: 11 rows from the top asks for nothing
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:158`: 10 rows from the top asks once
  - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:412` (component) shows the loading spinner above every note while the older page loads
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:417`: The spinner is shown while the page loads, with the notes still listed
  - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:234` (component) lowers the first note index by the notes of the last page too, and shows the beginning
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:240`: The beginning line is absent while older pages remain
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:246`: The first-note index drops by the 50 notes put above, which is what holds the reader in place
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:247`: Once the last page lands the header reads "This is the beginning of your love story"
  - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:278` (component) asks once for a page that fails, and again after scrolling away and back
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:291`: After a failed load, staying near the top does not ask again
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:295`: Scrolling away asks for nothing
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:297`: Coming back to the top asks once more
  - `tests/unit/stores/notesSlice.localCopy.test.ts:435` (unit) a merge over a thread shown from the copy does not keep the copy's hasMore guess
    - `tests/unit/stores/notesSlice.localCopy.test.ts:462`: One default older-page load on a thread starting at note 52 brings notes 2 to 51: exactly 50
  - `tests/unit/stores/notesSlice.offlineQueue.test.ts:700` (unit) an older page sends no lookup or query and changes nothing, then loads once online
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:707`: Offline the older-page load makes no partner lookup
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:708`: and no server request
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:712`: and sets no error
  - `src/components/love-notes/__tests__/MessageList.offlineLoadMore.test.tsx:66` (component) asks for nothing offline, and loads the older page on the next scroll once online
    - `src/components/love-notes/__tests__/MessageList.offlineLoadMore.test.tsx:77`: Offline, reaching the top does not ask for a page
    - `src/components/love-notes/__tests__/MessageList.offlineLoadMore.test.tsx:88`: Back online, the next scroll to the top asks once
  - `tests/e2e/notes/love-notes-row-heights.spec.ts:166` (e2e) [P1] loading older notes keeps the reader's note where it was, ${where}
    - `tests/e2e/notes/love-notes-row-heights.spec.ts:191`: In a real browser the reader's note moves no more than the tolerance when the older page of a 60-note thread lands

---

#### NOTES-05 (P1): Sending a text note shows it at once as "Sending...", empties the box, and sends notes one at a time in the order written. Enter sends, Shift+Enter starts a new line, Escape empties the box.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A browser test sends a note through the real box and sees it appear; store tests show the at-once sending state and the in-order, one-each sends; component tests cover the "Sending..." text, the emptied box and the three keys.
- **Stated behaviours:**
  - ✅ A sent text note shows at once, marked as sending
  - ✅ A sending note reads "Sending..."
  - ✅ The box is emptied after the send
  - ✅ Notes are sent one at a time in the order written
  - ✅ Enter sends
  - ✅ Shift+Enter starts a new line and does not send
  - ✅ Escape empties the box
- **Tests:**
  - `tests/e2e/notes/love-notes.spec.ts:71` (e2e) [P0] 4.2-E2E-003 should send a text message
    - `tests/e2e/notes/love-notes.spec.ts:94`: The typed note appears in the list right after Send is tapped
    - `tests/e2e/notes/love-notes.spec.ts:99`: The save request answers without an error
  - `tests/unit/stores/notesSlice.offlineQueue.test.ts:493` (unit) online: a note is queued and sent at once, showing as sending rather than waiting
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:497`: The note is in the thread marked sending as soon as sendNote returns
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:500`: and reaches the server
  - `tests/unit/stores/notesSlice.offlineQueue.test.ts:145` (unit) reconnect: the queue is sent in order, each once, under its own key
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:148`: Three queued notes reach the server in the order written, each under its own key
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:153`: with exactly three sends
  - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:599` (component) should show sending indicator
    - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:608`: A note that is sending shows the status text "Sending..."
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:463` (component) should clear input and image after successful send
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:488`: The box is empty after a successful send
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:613` (component) should send on Enter (without Shift)
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:622`: Enter sends the typed text
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:624`: exactly once
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:627` (component) should add newline on Shift+Enter
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:636`: Shift+Enter adds a line break to the text
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:637`: and sends nothing
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:640` (component) should clear input and image on Escape
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:665`: Escape empties the box

---

#### NOTES-06 (P1): Send is disabled for an empty note with no picture and for text over 1000 characters; a counter appears from 900 characters and "Message is too long (max 1000 characters)" shows over the limit. Web-page code is stripped from the text, and the server itself refuses text over 1000 characters or a note with neither text nor picture.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The disabled Send button, the counter, the over-limit alert, the stripping and both server refusals (each with an accepted case beside it) are asserted. The point at which the counter starts (900) is not: nothing checks its absence below it.
- **Stated behaviours:**
  - ✅ Send is disabled for an empty note with no picture
  - ✅ Send is disabled for text over 1000 characters
  - ✅ A character counter shows once the text is 900 characters or longer
  - ❌ No counter shows below 900 characters (the 900 threshold itself)
  - ✅ Over the limit an alert reading "Message is too long (max 1000 characters)" shows
  - ✅ Web-page code is stripped from the text
  - ✅ The server refuses text over 1000 characters
  - ✅ The server refuses a note with neither text nor picture, and accepts one with a picture only
- **Tests:**
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:298` (component) should be disabled when no text and no image
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:302`: Send is disabled with an empty box and no picture
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:334` (component) should be disabled when text exceeds limit
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:344`: Send is disabled with 1005 characters typed
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:141` (component) should show character counter at 900+ characters
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:150`: At 905 characters the counter reads exactly "905/1000"
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:167` (component) should show error message when over 1000 characters
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:176`: At 1005 characters an alert containing "Message is too long" shows (the "(max 1000 characters)" tail is not part of the match)
  - `tests/unit/utils/messageValidation.test.ts:49` (unit) strips HTML tags
    - `tests/unit/utils/messageValidation.test.ts:50`: Tags are removed and their text kept
  - `tests/unit/utils/messageValidation.test.ts:53` (unit) strips script tags
    - `tests/unit/utils/messageValidation.test.ts:54`: A script element is removed whole
  - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:210` (component) should sanitize content to prevent XSS
    - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:220`: A note whose text holds a script element is drawn as the plain text only
  - `supabase/tests/database/52_love_notes_text_or_picture.sql:53` (api) LNP-DB-003: no text and no picture (image_url null) is refused
    - `supabase/tests/database/52_love_notes_text_or_picture.sql:40`: Allowed: a picture with no text is accepted (LNP-DB-001)
    - `supabase/tests/database/52_love_notes_text_or_picture.sql:62`: Denied: no text and an empty picture path is refused (LNP-DB-004)
    - `supabase/tests/database/52_love_notes_text_or_picture.sql:71`: Denied: 1001 characters are refused (LNP-DB-005)
    - `supabase/tests/database/52_love_notes_text_or_picture.sql:80`: Allowed: a picture with a short caption is accepted (LNP-DB-006)
- **Gaps:**
  - Missing: No test types fewer than 900 characters and checks that no counter shows, so the 900 threshold is not pinned: the only counter checks are at 905 and 955.
- **Recommendation:** (component) Given the composer, when 899 characters are typed, then no counter shows; when one more is typed, then the counter reads "900/1000"; and when 1001 are typed, then the alert reads exactly "Message is too long (max 1000 characters)".

---

#### NOTES-07 (P0): A text note written offline is kept on the phone, shows "Waiting to send", survives a reload, and is sent once when the connection returns, at app start, or on the 5-minute check. If a send fails for a passing reason while online it is retried after 5, 10, 20 and 40 seconds, then every minute.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Three browser tests take notes written offline through the waiting state, a reload and the reconnect send; app tests pin the three triggers and a store test pins the retry delays to the millisecond.
- **Stated behaviours:**
  - ✅ A text note written offline is kept on the phone
  - ✅ It shows "Waiting to send"
  - ✅ It survives a reload
  - ✅ It is sent once, in order, when the connection returns
  - ✅ The queue is also sent at signed-in app start
  - ✅ The queue is also sent on the 5-minute check
  - ✅ A send that fails for a passing reason while online is retried after 5, 10, 20 and 40 seconds, then every minute
- **Tests:**
  - `tests/e2e/offline/love-notes-offline-send.spec.ts:220` (e2e) [P1] notes sent offline show at once as waiting to send, in order, and are queued
    - `tests/e2e/offline/love-notes-offline-send.spec.ts:233`: Each note sent offline shows "Waiting to send"
    - `tests/e2e/offline/love-notes-offline-send.spec.ts:238`: They show in the order written
    - `tests/e2e/offline/love-notes-offline-send.spec.ts:241`: They are in the device's note queue
  - `tests/e2e/offline/love-notes-offline-send.spec.ts:244` (e2e) [P1] queued notes survive a reload that gets no server answer
    - `tests/e2e/offline/love-notes-offline-send.spec.ts:258`: After a reload each still shows "Waiting to send"
    - `tests/e2e/offline/love-notes-offline-send.spec.ts:263`: The queue still holds all three
    - `tests/e2e/offline/love-notes-offline-send.spec.ts:266`: None has reached the server
  - `tests/e2e/offline/love-notes-offline-send.spec.ts:269` (e2e) [P1] after a reload, queued notes reach the partner once each, in order, when the connection returns
    - `tests/e2e/offline/love-notes-offline-send.spec.ts:290`: Exactly three rows reach the server once the connection returns
    - `tests/e2e/offline/love-notes-offline-send.spec.ts:295`: in the order written
    - `tests/e2e/offline/love-notes-offline-send.spec.ts:303`: and the queue empties
    - `tests/e2e/offline/love-notes-offline-send.spec.ts:318`: and none still reads "Waiting to send"
  - `tests/unit/App.localCopyRefresh.test.tsx:462` (component) on signed-in start
    - `tests/unit/App.localCopyRefresh.test.tsx:466`: The app asks for the note queue to be sent at a signed-in start
  - `tests/unit/App.localCopyRefresh.test.tsx:469` (component) on the window online event while signed in
    - `tests/unit/App.localCopyRefresh.test.tsx:475`: The app asks for the queue to be sent once when the connection returns
  - `tests/unit/App.localCopyRefresh.test.tsx:478` (component) on the 5-minute interval while signed in
    - `tests/unit/App.localCopyRefresh.test.tsx:489`: The app asks for the queue to be sent once when 5 minutes pass
  - `tests/unit/stores/notesSlice.queueRetry.test.ts:171` (unit) backs off 5, 10, 20, 40, then every 60 s
    - `tests/unit/stores/notesSlice.queueRetry.test.ts:174`: Runs seven failures through the schedule 5, 10, 20, 40, 60, 60, 60 seconds (lines 154-162)
    - `tests/unit/stores/notesSlice.queueRetry.test.ts:123`: No retry is sent a millisecond before each delay
    - `tests/unit/stores/notesSlice.queueRetry.test.ts:125`: and one is sent when the delay is reached

---

#### NOTES-08 (P2): Offline, a text note is refused with "You are offline. Love notes need a connection to send." when the partner is not already known on the phone, and the text stays in the box. A note delivered more than a minute after it was written shows the time it was written.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Store tests pin the refusal and its sentence, a component test shows the box keeping its text after that kind of refusal, and component plus unit tests pin the written-time rule on both sides of one minute. No browser test walks the refusal, but each stated part is asserted.
- **Stated behaviours:**
  - ✅ Offline with the partner not known on the phone, a text note is refused with "You are offline. Love notes need a connection to send."
  - ✅ The text stays in the box after that refusal
  - ✅ A note delivered more than a minute after it was written shows the time it was written
  - ✅ A note delivered within a minute shows its delivery time
- **Tests:**
  - `tests/unit/stores/notesSlice.offlineQueue.test.ts:644` (unit) with no partner loaded, a text send is refused before the lookup and nothing is queued
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:649`: The send is rejected as an offline refusal
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:653`: The error is "You are offline. Love notes need a connection to send."
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:657`: Nothing is added to the thread
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:658`: and nothing is queued
  - `tests/unit/stores/notesSlice.localCopyWrites.test.ts:329` (unit) offline with no partner loaded, a send is refused before the lookup and the copy is unchanged
    - `tests/unit/stores/notesSlice.localCopyWrites.test.ts:347`: The same sentence is set as the error when the partner is not known offline
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:553` (component) keeps the text and picture and shows no "Failed to send" of its own
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:560`: After an offline refusal the box still holds the typed text
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:559`: and the composer adds no message of its own
  - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:148` (component) shows when a late-delivered note was written, not when it arrived
    - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:156`: A note written five hours before delivery is labelled with the written time
  - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:162` (component) shows the delivery time when written_at is within a minute of it
    - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:170`: A note written 30 seconds before delivery is labelled with the delivery time
  - `src/utils/__tests__/dateUtils.test.ts:206` (unit) shows written_at once the gap passes a minute
    - `src/utils/__tests__/dateUtils.test.ts:208`: A gap of 61 seconds picks the written time
  - `src/utils/__tests__/dateUtils.test.ts:201` (unit) shows created_at when the gap is within a minute (a note sent at once)
    - `src/utils/__tests__/dateUtils.test.ts:203`: A gap of 58 seconds picks the delivery time

---

#### NOTES-09 (P1): A text note the server refuses for good shows "Failed to send · Tap to retry" with a red outline, and later notes still go out. Retry never creates a second copy; the bin on a failed note opens a dialog saying "This message failed to send. It will be deleted from this device."

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Store tests cover the failed mark, the later notes still sending and the single row after Retry; component tests pin the exact Retry wording, the outline and the dialog sentence; a browser test walks refuse, Retry and one bubble.
- **Stated behaviours:**
  - ✅ A text note the server refuses for good is marked failed and shows "Failed to send · Tap to retry"
  - ✅ The failed note has a red outline
  - ✅ Notes written after the refused one still go out
  - ✅ Retry never creates a second copy
  - ✅ The bin on a failed note opens a dialog saying "This message failed to send. It will be deleted from this device."
- **Tests:**
  - `tests/unit/stores/notesSlice.offlineQueue.test.ts:390` (unit) server rejection: the note and its queue row are marked failed, with the banner
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:393`: A note the server rejects is marked failed, no longer sending
  - `tests/unit/stores/notesSlice.offlineQueue.test.ts:398` (unit) server rejection: the notes after the rejected one still send
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:401`: The two notes after the rejected one reach the server
  - `tests/unit/stores/notesSlice.offlineQueue.test.ts:411` (unit) server rejection: Retry resends under the same key and clears the failure
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:416`: Retry sends the note under its original key
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:417`: and the server holds three rows, not four
  - `tests/e2e/errors/check-error-path-consistency.spec.ts:14` (e2e) [P1] DW38-E2E-001 note send and retry show the plain refusal, then successful retry clears it
    - `tests/e2e/errors/check-error-path-consistency.spec.ts:45`: After a refused send one bubble shows
    - `tests/e2e/errors/check-error-path-consistency.spec.ts:69`: with its Retry button
    - `tests/e2e/errors/check-error-path-consistency.spec.ts:87`: A successful Retry sends the identical payload, same key
    - `tests/e2e/errors/check-error-path-consistency.spec.ts:97`: and still exactly one bubble shows
    - `tests/e2e/errors/check-error-path-consistency.spec.ts:99`: with no Retry button
  - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:675` (component) should show error state with retry button
    - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:685`: A failed note shows a Retry button reading "Failed to send"
    - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:689`: and its bubble carries the danger-coloured outline
  - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:120` (component) offers removal on a failed send, handing over the note with its temp id
    - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:128`: The bin on a failed note asks to remove that note
    - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:130`: The Retry button reads exactly "Failed to send · Tap to retry"
  - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:164` (component) says a failed note failed to send, not that the partner keeps a copy
    - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:176`: The dialog reads "This message failed to send. It will be deleted from this device."
  - `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx:173` (component) confirming removes the note from the screen and its row from the queue
    - `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx:178`: On the real screen the bin on a failed note opens the dialog with that sentence
    - `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx:183`: Confirming removes the note
    - `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx:187`: and its queued row

---

#### NOTES-10 (P2): The app allows at most 10 online sends or retries per minute; notes queued offline are not counted. An 11th send keeps the text and shows "Failed to send. Try again." under the box; an 11th retry shows the banner "Rate limit exceeded: Maximum 10 messages per minute".

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Store tests pin the limit of 10, the one-minute window, the uncounted offline notes and the exact banner sentence on Retry; a component test shows the composer keeping the text with "Failed to send. Try again." when a send throws. No single test renders the 11th send or retry from tap to message, the proof is the two levels together.
- **Stated behaviours:**
  - ✅ At most 10 online sends in a minute: the 11th is refused, and sends a full minute old no longer count
  - ✅ A Retry at the limit is refused too
  - ✅ Notes queued offline are not counted
  - ✅ An 11th send keeps the text and shows "Failed to send. Try again." under the box
  - ✅ An 11th retry shows the banner "Rate limit exceeded: Maximum 10 messages per minute"
- **Tests:**
  - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:205` (unit) online at the limit, a text note is refused and nothing is shown or queued
    - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:209`: With ten sends in the last minute, the next send is rejected with "Rate limit exceeded: Maximum 10 messages per minute"
    - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:211`: Nothing is shown
    - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:212`: or queued
  - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:215` (unit) online, ten sends exactly a minute old have left the window
    - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:222`: Ten sends exactly 60 seconds old do not block a new one
  - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:196` (unit) online, a sent text note is counted
    - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:202`: An online send adds one to the count
  - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:182` (unit) eleven text notes written offline are all queued, and none is counted
    - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:191`: Eleven notes written offline are all queued
    - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:192`: and the count stays empty
  - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:227` (unit) online at the limit, Retry resolves and shows the rate-limit error
    - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:235`: A Retry at the limit sets the banner text to the rate-limit sentence
    - `tests/unit/stores/notesSlice.queueRateLimit.test.ts:237`: and sends nothing
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:570` (component) any other failure, such as a failed save to the offline queue, still shows it
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:578`: A send that throws an ordinary error shows exactly "Failed to send. Try again." in the composer
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:579`: and the box keeps the text
  - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:236` (component) announces the error banner as an alert
    - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:243`: The screen draws the store's error text in the banner

---

#### NOTES-11 (P1): The picture button accepts one JPEG, PNG or WebP image up to 25 MB; other types or bigger files show an error and are not attached. The attached picture shows a thumbnail with its size and estimated shrunk size, can be removed, and can be sent with or without a caption.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The picker filter, the thumbnail with both sizes, Remove and sending with or without a caption are asserted. The rule that decides which files are refused (type and 25 MB) is mocked in every test, and no test checks that a refused file stays unattached.
- **Stated behaviours:**
  - ✅ The picture button offers only JPEG, PNG and WebP files
  - ✅ When the app's file check rejects a file, its error shows
  - ❌ The app's file check itself rejects other types
  - ❌ The app's file check itself rejects files over 25 MB and accepts up to 25 MB
  - ❌ A rejected file is not attached
  - ✅ An attached picture shows a thumbnail
  - ✅ The thumbnail shows its size and estimated shrunk size
  - ✅ The attached picture can be removed
  - ✅ It can be sent without a caption
  - ✅ It can be sent with a caption
- **Tests:**
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:188` (component) lets the picker choose only JPEG, PNG and WebP images
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:193`: The file input accepts exactly image/jpeg, image/png and image/webp
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:214` (component) should show error for invalid image file
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:231`: When the (mocked) file check answers invalid, its error text shows as an alert
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:197` (component) should show ImagePreview when image is selected
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:210`: A chosen picture shows its preview
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:272` (component) should remove image when remove button clicked in preview
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:292`: Tapping Remove takes the preview away
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:390` (component) sends a selected picture with no caption
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:410`: A picture with no text is sent with empty text and the file
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:435` (component) sends the caption together with the selected picture
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:459`: A picture with a caption is sent with both
  - `src/components/love-notes/__tests__/ImagePreview.test.tsx:70` (component) should display original file size
    - `src/components/love-notes/__tests__/ImagePreview.test.tsx:75`: A 2 MB file shows "2.0 MB"
  - `src/components/love-notes/__tests__/ImagePreview.test.tsx:78` (component) should display estimated compressed size
    - `src/components/love-notes/__tests__/ImagePreview.test.tsx:84`: The estimated shrunk size shows as "~512.0 KB" for a 5 MB file
- **Gaps:**
  - Missing: The browser tests run the real check, but only with a PNG it accepts, and one component test pins the picker's accept list; no test hands the real check another type (the only rejection test, MessageInput.test.tsx:214-236, mocks the validator), so the rejection itself is still unproven.
  - Missing: No test proves the 25 MB limit: no file of 25 MB is accepted and none above it is refused anywhere.
  - Missing: No test checks that a rejected file leaves no thumbnail in the box (the one rejection test asserts only the error text).
- **Considered and rejected:**
  - `src/services/__tests__/loveNoteImageService.test.ts:182` should throw error for invalid file: The file check is replaced by a mock that is told to answer invalid (line 185), so the type list and the 25 MB limit are never run.
- **Recommendation:** (unit) Given the real imageCompressionService.validateImageFile, when it is given a JPEG, a PNG and a WebP of exactly 25 MB, then each is valid; when given a GIF or a PDF, then it answers the unsupported-format error; and when given a JPEG of 25 MB plus one byte, then it answers the too-large error. Plus a component test: given a file the check rejects, then no "Selected image preview" is shown.

---

#### NOTES-12 (P1): A picture note needs a connection: offline it is refused before anything shows, the banner gives the reason, and the text and picture stay in the box. Online it appears at once with an "Uploading..." overlay, is shrunk to at most 2048 pixels a side as a JPEG at 80% quality, uploaded, then stored and delivered.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The offline refusal is proven in a browser, and the online send is proven stored and delivered live. The shrinking limits are never exercised, and the link between a real send and the "Uploading..." overlay is not asserted.
- **Stated behaviours:**
  - ✅ Offline, a picture note is refused before anything shows or is sent
  - ✅ The banner gives the reason
  - ✅ The text and picture stay in the box
  - ✅ Online, the note appears in the thread at once, while the upload is still running
  - ✅ A note marked as uploading draws an "Uploading..." overlay
  - ❌ The note just sent is marked as uploading, so the overlay actually shows during the upload
  - ❌ The picture is shrunk to at most 2048 pixels a side as a JPEG at 80% quality
  - ✅ The picture is uploaded and the note stored with it
  - ✅ The note is delivered to the partner
- **Tests:**
  - `tests/e2e/offline/needs-a-connection.spec.ts:454` (e2e) [P1] a picture note is refused with one message, and the composer keeps text and picture
    - `tests/e2e/offline/needs-a-connection.spec.ts:471`: Offline, the banner reads "You are offline. Notes with a picture need a connection to send."
    - `tests/e2e/offline/needs-a-connection.spec.ts:475`: No write request left the browser
    - `tests/e2e/offline/needs-a-connection.spec.ts:480`: The box keeps the text
    - `tests/e2e/offline/needs-a-connection.spec.ts:481`: and the picture
    - `tests/e2e/offline/needs-a-connection.spec.ts:482`: No bubble was added
    - `tests/e2e/offline/needs-a-connection.spec.ts:483`: Nothing was stored
  - `tests/unit/stores/notesSlice.offlineQueue.test.ts:543` (unit) offline: an image note is refused before anything is shown or uploaded
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:551`: The send is rejected with the picture-needs-a-connection sentence
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:560`: Nothing is added to the thread
    - `tests/unit/stores/notesSlice.offlineQueue.test.ts:562`: and no upload starts
  - `tests/unit/stores/notesSlice.reply.test.ts:216` (unit) stores the day, shows the box on the optimistic and the confirmed note, and clears the bar
    - `tests/unit/stores/notesSlice.reply.test.ts:228`: While the upload is held open the picture note is already in the thread, marked sending
    - `tests/unit/stores/notesSlice.reply.test.ts:238`: After the upload the stored row carries the uploaded path
  - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:306` (component) shows Uploading... over a picture that is still uploading
    - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:315`: A note flagged as uploading shows "Uploading..." over its picture
  - `tests/e2e/notes/love-notes-picture-only.spec.ts:97` (e2e) [P0] sends, shows in both threads live and after a reload, and stores content ''
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:158`: The stored note holds the path the upload answered
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:167`: It shows once in the sender's thread
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:172`: with no upload overlay left once sent
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:179`: It reaches the partner's open thread
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:181`: with no thread re-read delivering it instead
- **Gaps:**
  - Missing: No test runs the real shrinking code: no picture is ever checked to come out at most 2048 pixels a side, as a JPEG, at 80% quality. Every store and service test mocks compressImage.
  - Missing: No test checks that the note added on send is marked as uploading, so nothing fails if the "Uploading..." overlay never shows during a real send (the browser test only checks the overlay is gone afterwards).
- **Considered and rejected:**
  - `src/services/__tests__/loveNoteImageService.test.ts:135` should compress and upload image via Edge Function successfully: The shrinking service is a mock (lines 88-90); line 160 only checks it was called with the file, so the 2048-pixel size, the JPEG format and the 80% quality are never produced or checked.
- **Recommendation:** (unit) Given the real imageCompressionService.compressImage and a 4000 by 3000 picture, when it is compressed, then the result is a JPEG no larger than 2048 pixels on its longer side and the canvas was asked for quality 0.8. Plus a store test: given an online picture send with the upload held open, then the note in the thread has imageUploading true.

---

#### NOTES-13 (P1): If a picture note's upload or save fails it shows "Failed to send · Tap to retry"; Retry reuses the shrunk picture, never makes a second note, and is refused offline. A picture note the database refuses for good goes back to the box with "Something went wrong and this note couldn't be sent."

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Browser tests cover the failed upload, the cut-off save, the offline Retry refusal and the for-good refusal returning to the box with its sentence; store tests show Retry working from the kept picture and never storing a second note. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ A picture note whose upload fails stays in the thread, failed, with Retry
  - ✅ A picture note whose save fails stays in the thread, failed, with Retry
  - ✅ The failed note reads "Failed to send · Tap to retry"
  - ❌ Retry reuses the shrunk picture kept with the note
  - ✅ Retry never makes a second note
  - ✅ Retry is refused offline and the note stays failed
  - ✅ A picture note the database refuses for good goes back to the box: text and picture kept, no bubble left
  - ✅ with the banner "Something went wrong and this note couldn't be sent."
- **Tests:**
  - `tests/e2e/offline/needs-a-connection.spec.ts:489` (e2e) [P1] Retry on a failed picture note is refused, and the note stays failed
    - `tests/e2e/offline/needs-a-connection.spec.ts:505`: With the upload aborted, the note shows its Retry button
    - `tests/e2e/offline/needs-a-connection.spec.ts:514`: Retry tapped offline puts the needs-a-connection sentence in the banner
    - `tests/e2e/offline/needs-a-connection.spec.ts:518`: No write request is sent
    - `tests/e2e/offline/needs-a-connection.spec.ts:520`: The note still shows Retry
  - `tests/e2e/notes/love-notes-picture-only.spec.ts:257` (e2e) [P1] a picture note whose insert loses its connection stays failed with Retry
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:281`: When the save is cut off the note stays in the thread with Retry
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:283`: and no refusal banner shows
  - `tests/e2e/notes/love-notes-picture-only.spec.ts:198` (e2e) [P1] a picture note the database refuses goes back to the composer with the reason in the banner
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:234`: The banner reads "Something went wrong and this note couldn't be sent."
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:239`: The box keeps the text
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:240`: and the picture
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:241`: No bubble is left
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:242`: and no Retry
  - `tests/unit/stores/notesSlice.idempotency.test.ts:286` (unit) a send that fails on the way keeps a failed note with its image and no banner
    - `tests/unit/stores/notesSlice.idempotency.test.ts:290`: The note is marked failed
    - `tests/unit/stores/notesSlice.idempotency.test.ts:292`: and keeps the shrunk picture it was sent with
  - `tests/unit/stores/notesSlice.idempotency.test.ts:296` (unit) a CHECK failure on retry shows the banner and keeps the same image blob
    - `tests/unit/stores/notesSlice.idempotency.test.ts:302`: After a Retry the note still holds the very same picture data
  - `tests/unit/stores/notesSlice.idempotency.test.ts:305` (unit) a retry that lands clears the banner and stores one row under the note's tempId
    - `tests/unit/stores/notesSlice.idempotency.test.ts:312`: After Retry lands the server holds one row
    - `tests/unit/stores/notesSlice.idempotency.test.ts:313`: under the note's original key
  - `tests/unit/stores/notesSlice.idempotency.test.ts:483` (unit) deletes the object the resolved row does not reference
    - `tests/unit/stores/notesSlice.idempotency.test.ts:500`: When the first save had landed but its answer was lost, Retry still leaves one note
  - `tests/unit/stores/notesSlice.idempotency.test.ts:506` (unit) keeps the object when the retry is the attempt that lands
    - `tests/unit/stores/notesSlice.idempotency.test.ts:525`: Retry, given only the note's id, uploads the kept picture again and the stored row points at it
  - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:120` (component) offers removal on a failed send, handing over the note with its temp id
    - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:130`: The Retry button reads exactly "Failed to send · Tap to retry"
- **Gaps:**
  - Missing: Retry reuses the shrunk picture kept with the note: The tests show the failed note keeps the shrunk picture and that a retry uploads again and lands one row, but no assertion anywhere checks that the retry uploads that kept picture or that the picture is not shrunk a second time (the upload and shrink functions are mocks whose arguments and call counts are never checked on a retry).

---

#### NOTES-14 (P0): The upload service accepts a picture only from a signed-in person, at most 10 uploads per person per minute, at most 5 MB, and only if the file's contents really are a JPEG, PNG, WebP or GIF. It stores the picture in the uploader's own folder and refuses the upload if the limit check itself fails.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Sign-in, the 10-a-minute limit, the 5 MB cap, the own-folder path, the refusal of non-image contents and failing closed are each proven with an allowed and a refused case against the real function or its handler. Of the four accepted formats only PNG is ever sent.
- **Stated behaviours:**
  - ✅ A signed-in person can upload a picture
  - ✅ A request with no sign-in, or a rejected one, is refused and stores nothing
  - ✅ At most 10 uploads per person per minute: the 11th is refused
  - ✅ Each person is counted apart, and the count starts again after a minute
  - ✅ At most 5 MB: exactly 5 MB is accepted and one byte more is refused, storing nothing
  - ✅ A file whose contents are not an image is refused
  - ✅ A file whose contents are a PNG is accepted
  - ❌ Files whose contents are a JPEG, a WebP or a GIF are accepted
  - ✅ The picture is stored in the uploader's own folder
  - ✅ The upload is refused when the limit check itself fails
- **Tests:**
  - `tests/api/upload-love-note-image-limits.spec.ts:113` (api) [P0] a supported octet-stream upload is accepted under the uploader prefix
    - `tests/api/upload-love-note-image-limits.spec.ts:133`: A signed-in upload answers 200
    - `tests/api/upload-love-note-image-limits.spec.ts:142`: The function reports the contents as image/png
    - `tests/api/upload-love-note-image-limits.spec.ts:144`: The stored path starts with the uploader's own id
    - `tests/api/upload-love-note-image-limits.spec.ts:158`: Exactly one object was written
    - `tests/api/upload-love-note-image-limits.spec.ts:159`: and it is in the uploader's folder
  - `tests/api/upload-love-note-image-limits.spec.ts:169` (api) [P0] ten uploads share one count across isolates and the eleventh is refused
    - `tests/api/upload-love-note-image-limits.spec.ts:201`: Each of the first ten uploads answers 200
    - `tests/api/upload-love-note-image-limits.spec.ts:215`: The eleventh answers 429
    - `tests/api/upload-love-note-image-limits.spec.ts:217`: with "Rate limit exceeded"
    - `tests/api/upload-love-note-image-limits.spec.ts:220`: and only the ten were stored
  - `tests/api/upload-love-note-image-limits.spec.ts:225` (api) [P0] a body at exactly the cap is accepted
    - `tests/api/upload-love-note-image-limits.spec.ts:247`: A 5 MB body answers 200
  - `tests/api/upload-love-note-image-limits.spec.ts:259` (api) [P0] one byte past the cap is refused with 413 and writes nothing
    - `tests/api/upload-love-note-image-limits.spec.ts:278`: A body of 5 MB plus one byte answers 413
    - `tests/api/upload-love-note-image-limits.spec.ts:283`: and nothing was stored
  - `tests/api/upload-love-note-image-limits.spec.ts:326` (api) [P0] an unauthenticated request is refused with 401 and writes nothing
    - `tests/api/upload-love-note-image-limits.spec.ts:341`: A request with no token answers 401
    - `tests/api/upload-love-note-image-limits.spec.ts:345`: and nothing was stored
  - `supabase/functions/upload-love-note-image/handler.test.ts:565` (unit) format and content
    - `supabase/functions/upload-love-note-image/handler.test.ts:595`: Step "a body whose magic bytes are not an image is refused with 415": plain text answers 415
    - `supabase/functions/upload-love-note-image/handler.test.ts:599`: and is not stored
    - `supabase/functions/upload-love-note-image/handler.test.ts:611`: Step "a normal octet-stream upload succeeds with the uploader-prefixed path": PNG bytes are stored as image/png
  - `supabase/functions/upload-love-note-image/handler.test.ts:666` (unit) unchanged paths
    - `supabase/functions/upload-love-note-image/handler.test.ts:692`: Step "a rejected bearer token is refused with 401 before the body is read": a token the auth server rejects answers 401
  - `supabase/functions/upload-love-note-image/handler.test.ts:772` (unit) the shared rate limiter
    - `supabase/functions/upload-love-note-image/handler.test.ts:878`: Step "an RPC error fails closed with 500, reads no body and stores nothing": a failed limit check answers 500
    - `supabase/functions/upload-love-note-image/handler.test.ts:881`: and stores nothing
    - `supabase/functions/upload-love-note-image/handler.test.ts:901`: A malformed limit answer also answers 500
    - `supabase/functions/upload-love-note-image/handler.test.ts:924`: and so does a limit call that throws
  - `supabase/tests/database/34_love_note_upload_counts.sql:133` (api) LNU-DB-010: ten uploads in one window are all allowed, remaining 9 down to 0
    - `supabase/tests/database/34_love_note_upload_counts.sql:140`: and refuses the eleventh (LNU-DB-011)
    - `supabase/tests/database/34_love_note_upload_counts.sql:180`: A second person's first claim is allowed: counts are per person (LNU-DB-016)
    - `supabase/tests/database/34_love_note_upload_counts.sql:203`: A window older than a minute starts again (LNU-DB-018)
    - `supabase/tests/database/34_love_note_upload_counts.sql:223`: A window exactly one minute old starts again too (LNU-DB-020)
- **Gaps:**
  - Missing: No test sends a file whose contents are a JPEG, a WebP or a GIF: every accepted upload in the Deno tests and the API tests carries PNG bytes, so the function could stop recognising the other three formats (JPEG is the one the app really sends) and no test would fail.
- **Recommendation:** (unit) Given the upload handler and a signed-in caller, when the body starts with JPEG bytes (FF D8 FF), with WebP bytes (RIFF....WEBP) and with GIF bytes (GIF89a), then each answers 200 and is stored with the matching content type (image/jpeg, image/webp, image/gif).

---

#### NOTES-15 (P0): The server lets a person send a note only as themselves and only to their currently linked partner; only sender and recipient can read it, and nobody can edit it. Note pictures can be read only by the uploader and their partner, and deleted only by the uploader.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Sending and reading notes are proven at the database with allowed and refused cases. The no-edit rule and the picture rules have only allowed cases (seen through the browser) and a check of policy names: no refused case is ever run for them.
- **Stated behaviours:**
  - ✅ A person can send a note as themselves to their linked partner
  - ✅ A note naming somebody else as the sender is refused
  - ✅ A note to anyone who is not the current linked partner is refused, as is any note from a person with no partner
  - ✅ The sender and the recipient can read the note
  - ✅ Nobody else can read it
  - ❌ Nobody can edit a note (an update is refused)
  - ✅ The uploader and their partner can read a note picture
  - ❌ Nobody else can read a note picture
  - ✅ The uploader can delete their note picture
  - ❌ Nobody but the uploader can delete it (the partner is refused)
- **Tests:**
  - `supabase/tests/database/53_love_notes_partner_only.sql:94` (api) LNP2-DB-005: a note to the caller's partner is accepted
    - `supabase/tests/database/53_love_notes_partner_only.sql:100`: Denied: a note to an account that is not the caller's partner (LNP2-DB-006)
    - `supabase/tests/database/53_love_notes_partner_only.sql:107`: Denied: a note to another couple's member (LNP2-DB-007)
    - `supabase/tests/database/53_love_notes_partner_only.sql:114`: Denied: a note naming another person as sender (LNP2-DB-008)
    - `supabase/tests/database/53_love_notes_partner_only.sql:124`: Denied: any note from a caller with no partner (LNP2-DB-009)
    - `supabase/tests/database/53_love_notes_partner_only.sql:133`: Only the one allowed note was stored (LNP2-DB-010)
  - `supabase/tests/database/17_love_note_removals.sql:158` (api) LNR-DB-007: the partner still reads the note, content and image intact
    - `supabase/tests/database/17_love_note_removals.sql:169`: Denied: a third person reads none of the two partners' conversation (LNR-DB-008)
    - `supabase/tests/database/17_love_note_removals.sql:299`: Allowed: the sender reads a page of the conversation (LNR-DB-019)
  - `tests/e2e/notes/love-notes-picture-only.spec.ts:97` (e2e) [P0] sends, shows in both threads live and after a reload, and stores content ''
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:190`: After a reload both the uploader's and the partner's thread show the picture note
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:194`: with no picture-load error on either side
  - `tests/e2e/notes/love-notes-picture-only.spec.ts:198` (e2e) [P1] a picture note the database refuses goes back to the composer with the reason in the banner
    - `tests/e2e/notes/love-notes-picture-only.spec.ts:251`: The uploader's own delete removes the stored picture
- **Gaps:**
  - Missing: No server test tries to edit a note (as sender, recipient or anyone) and sees it refused; only the list of policy names is checked.
  - Missing: No server test tries to read a note picture as someone who is neither the uploader nor their partner and sees it refused.
  - Missing: No server test tries to delete a note picture as the partner (or anyone but the uploader) and sees it refused.
- **Considered and rejected:**
  - `supabase/tests/database/26_love_notes_and_users_policies.sql:23` LN-DB-POL: love_notes carries exactly the two expected policies: It compares policy names only. It never attempts an update of a note, so it does not show an edit being refused.
  - `supabase/tests/database/16_photos_storage_update_policy.sql:17` PH-DB-001: storage.objects carries exactly the nine expected policies: It lists the four love-note picture policies by name only. No statement tries to read or delete a picture as a third person or as the partner.
- **Recommendation:** (api) Given a linked couple and a third signed-in account, with a picture stored in the uploader's folder of the love-notes-images bucket: when the third account asks for the picture, then it is refused; when the partner asks, then it is served; when the partner tries to delete it, then it is still there; when the uploader deletes it, then it is gone. And given a stored note, when its sender and its recipient each try to change its text, then no row changes.

---

#### NOTES-16 (P1): While Love Notes is open, the partner's new note appears without a reload, with a short vibration. At the bottom the list follows it; scrolled up, a "New message" button appears instead. Only notes from the current partner addressed to this person are accepted.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Live arrival is proven between two real browsers, following versus the button is proven at component and browser level, and the partner-only filter by hook and message-check tests. The vibration on arrival is never asserted, nor are the button's words.
- **Stated behaviours:**
  - ✅ While Love Notes is open, the partner's new note appears without a reload
  - ❌ The arriving note gives a short vibration
  - ✅ At the bottom, the list follows the new note and no button shows
  - ✅ Scrolled up, a button appears instead of following
  - ❌ That button is labelled "New message"
  - ✅ A note from anyone but the current partner is dropped
  - ✅ A note addressed to somebody else is dropped
- **Tests:**
  - `tests/e2e/notes/love-notes-realtime.spec.ts:81` (e2e) [P1] DW-90-E2E-001 delivers a sent note to the partner over the private couple topic
    - `tests/e2e/notes/love-notes-realtime.spec.ts:261`: The sender's broadcast is accepted (202)
    - `tests/e2e/notes/love-notes-realtime.spec.ts:277`: The note shows in the partner's open thread
    - `tests/e2e/notes/love-notes-realtime.spec.ts:278`: with no thread re-read started after the send, so it arrived live
  - `src/hooks/__tests__/useRealtimeMessages.messages.test.ts:148` (unit) delivers a partner note to the thread and to the caller
    - `src/hooks/__tests__/useRealtimeMessages.messages.test.ts:161`: A partner's broadcast note is added to the thread
  - `src/hooks/__tests__/useRealtimeMessages.messages.test.ts:182` (unit) drops a note whose sender is not the partner
    - `src/hooks/__tests__/useRealtimeMessages.messages.test.ts:188`: A note from an outsider is not added
  - `src/hooks/__tests__/useRealtimeMessages.messages.test.ts:192` (unit) drops a note addressed to somebody else
    - `src/hooks/__tests__/useRealtimeMessages.messages.test.ts:198`: A note addressed to another person is not added
  - `tests/unit/api/broadcastSchemas.test.ts:160` (unit) drops a note whose sender is not the partner
    - `tests/unit/api/broadcastSchemas.test.ts:161`: The message check rejects a note whose sender is not the partner
  - `tests/unit/api/broadcastSchemas.test.ts:164` (unit) drops a note addressed to somebody else
    - `tests/unit/api/broadcastSchemas.test.ts:165`: The message check rejects a note addressed to another person
  - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:300` (component) follows a new note arriving at the bottom, with no New message button
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:309`: At the bottom the list is told to follow the new note
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:311`: and no new-message button shows
  - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:314` (component) does not follow a reader who has scrolled up, and shows the New message button instead
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:323`: Scrolled up, the list is told not to follow
    - `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:324`: and the new-message button shows
  - `tests/e2e/notes/love-notes-back-to-reply.spec.ts:440` (e2e) [P1] a note that arrived while away shows the New message button and the reply stays
    - `tests/e2e/notes/love-notes-back-to-reply.spec.ts:490`: In a browser, a partner's note arriving while the reader is not at the bottom shows the new-message button
    - `tests/e2e/notes/love-notes-back-to-reply.spec.ts:512`: and tapping it brings the arrived note into view
- **Gaps:**
  - Missing: No test checks that a partner's note arriving causes the short vibration (useRealtimeMessages calls playHaptic([30], 'arrival'), and none of its tests look at it).
  - Missing: No test reads the button's visible words "New message": every check finds it by its test id only.
- **Considered and rejected:**
  - `src/utils/__tests__/haptics.test.ts:203` plays each feel as its iPhone haptic and never calls the Vibration API: Line 213 calls the vibration helper directly with the arrival pattern. It shows what the helper does, not that a note arriving in Love Notes triggers it; no test of the receiving hook checks the vibration.
- **Recommendation:** (unit) Given the receiving hook joined with the partner known and the vibration helper spied, when the partner's note arrives, then the helper is called once with the 30 ms arrival pattern; and when a note from an outsider arrives, then it is not called.

---

#### NOTES-17 (P1): Under the partner's name the screen shows "Connected", "Reconnecting…" after a drop (5 tries), then "Not receiving new notes". It starts again when the network returns or the sign-in renews and re-reads the thread; the thread also refreshes at signed-in start and on reconnect, keeping older pages and unsent notes.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests pin the three status lines, hook tests pin the five retries, both restart signals and the re-read on rejoin, store tests pin what a refresh keeps, and two browser tests show recovery after a renewed sign-in and after a reconnect.
- **Stated behaviours:**
  - ✅ Under the partner's name the screen shows "Connected" when the feed is up
  - ✅ After a drop it shows "Reconnecting…"
  - ✅ It tries 5 times, then stops
  - ✅ Then it shows "Not receiving new notes"
  - ✅ It starts again when the network returns
  - ✅ It starts again when this account's sign-in renews
  - ✅ On rejoining it re-reads the thread
  - ✅ The thread also refreshes at signed-in start
  - ✅ The thread also refreshes on reconnect
  - ✅ A refresh keeps the older pages already loaded
  - ✅ A refresh keeps unsent notes
- **Tests:**
  - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:144` (component) shows a quiet "Connected" line with a good dot when the feed is up
    - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:149`: The line under the partner's name reads exactly "Connected"
  - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:194` (component) says the feed is reconnecting while it still might recover
    - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:198`: The notice reads "Reconnecting"
    - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:207`: and sits in the partner row
  - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:210` (component) says the feed has stopped once it has given up
    - `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:216`: The notice reads "Not receiving new notes"
  - `src/hooks/__tests__/useRealtimeMessages.closes.test.ts:319` (unit) reports the feed as connected, then reconnecting, then disconnected
    - `src/hooks/__tests__/useRealtimeMessages.closes.test.ts:333`: Joined reports connected
    - `src/hooks/__tests__/useRealtimeMessages.closes.test.ts:338`: A channel error reports reconnecting
    - `src/hooks/__tests__/useRealtimeMessages.closes.test.ts:352`: After the retry ceiling it reports disconnected
  - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:200` (unit) should stop retrying after max retries (5)
    - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:236`: Six joins in all: the first and five retries
    - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:264`: A further error and the longest wait start no seventh
  - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:307` (unit) re-arms a feed that gave up when the network comes back, and catches up on join
    - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:315`: The online event opens a new channel after the give-up
    - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:316`: and the status goes back to reconnecting
    - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:324`: Once joined it asks for one refresh
    - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:325`: of the love-notes thread
  - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:330` (unit) re-arms a feed that gave up when this account's sign-in renews, not another's
    - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:337`: Another account's renewal opens nothing
    - `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:344`: This account's renewal opens a new channel
  - `tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:191` (e2e) [P1] DW-378-E2E-001 a daily pick and a note arrive live after an expired session renews
    - `tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:372`: In a browser, after the sign-in renews, the partner's note shows on the open Love Notes screen
    - `tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:376`: with no thread re-read delivering it instead
  - `tests/unit/App.localCopyRefresh.test.tsx:229` (component) on signed-in start
    - `tests/unit/App.localCopyRefresh.test.tsx:233`: The app refreshes the saved copies once at a signed-in start
  - `tests/unit/App.localCopyRefresh.test.tsx:246` (component) on the window online event while signed in
    - `tests/unit/App.localCopyRefresh.test.tsx:252`: and once more when the connection returns
  - `tests/unit/stores/notesSlice.localCopy.test.ts:340` (unit) registers itself as the love-notes refresher, which re-reads the server (reconnect)
    - `tests/unit/stores/notesSlice.localCopy.test.ts:343`: The thread registers itself as the refresher for the love-notes copy
    - `tests/unit/stores/notesSlice.localCopy.test.ts:353`: Running it re-reads the server and shows the new note
  - `tests/unit/stores/notesSlice.localCopy.test.ts:410` (unit) the registered refresher keeps scrolled-back pages (reconnect)
    - `tests/unit/stores/notesSlice.localCopy.test.ts:430`: After the refresher runs on a 60-note scrolled-back thread, all 60 older notes plus the new one are still there
  - `tests/unit/stores/notesSlice.localCopy.test.ts:395` (unit) a refresh keeps a failed note last and the older pages first
    - `tests/unit/stores/notesSlice.localCopy.test.ts:406`: A refresh keeps the older pages first and the unsent note last
  - `tests/e2e/offline/love-notes-offline-copy.spec.ts:147` (e2e) [P1] a note written while offline appears after reconnect without a reload
    - `tests/e2e/offline/love-notes-offline-copy.spec.ts:175`: On reconnect the app re-reads the thread
    - `tests/e2e/offline/love-notes-offline-copy.spec.ts:197`: and the partner's note written meanwhile shows without a reload

---

#### NOTES-18 (P1): "Reply in Love Notes" on a daily question both partners answered opens Love Notes with a bar, "Replying to today's question", showing the question and both picks. The next note sent, text or picture, is attached to that question; the X stops replying; the bar is gone after a reload or sign-out.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Two-browser Playwright tests prove the bar, the attachment of text and picture notes (read back from the database), the X and the reload; the bar title is asserted in a component test and the sign-out reset in the composed-store test.
- **Stated behaviours:**
  - ✅ "Reply in Love Notes" on a day both answered opens Love Notes with the reply bar
  - ✅ The bar is titled "Replying to today's question"
  - ✅ The bar shows the question and both picks
  - ✅ The next text note sent is attached to that question
  - ✅ The next picture note sent (with or without text) is attached to that question
  - ✅ The X stops replying, and a note sent after it is not attached
  - ✅ The bar is gone after a reload
  - ✅ The bar is gone after sign-out
- **Tests:**
  - `tests/e2e/notes/love-notes-reply.spec.ts:277` (e2e) [P0] the reply bar shows the question and picks, X stops it, a view change keeps it and a reload drops it
    - `tests/e2e/notes/love-notes-reply.spec.ts:285`: the reveal button reads "Reply in Love Notes"
    - `tests/e2e/notes/love-notes-reply.spec.ts:233`: tapping it shows the reply bar in Love Notes (startReply helper)
    - `tests/e2e/notes/love-notes-reply.spec.ts:291`: bar shows the question
    - `tests/e2e/notes/love-notes-reply.spec.ts:292`: bar shows own pick as "You: ..."
    - `tests/e2e/notes/love-notes-reply.spec.ts:293`: bar shows the partner pick by name
    - `tests/e2e/notes/love-notes-reply.spec.ts:302`: bar gone after a reload
    - `tests/e2e/notes/love-notes-reply.spec.ts:308`: X removes the bar
  - `tests/e2e/notes/love-notes-reply.spec.ts:311` (e2e) [P0] a note sent after X has no box in either thread; a reply shows its box live, by side, after a reload and twice
    - `tests/e2e/notes/love-notes-reply.spec.ts:331`: a note sent after X has no question box
    - `tests/e2e/notes/love-notes-reply.spec.ts:344`: stored rows: note after X has no day id, the reply carries the day id
  - `tests/e2e/notes/love-notes-reply.spec.ts:517` (e2e) [P0] a picture with text shows its box on the sender and live on the partner, after a reload, and closes the bar
    - `tests/e2e/notes/love-notes-reply.spec.ts:541`: the stored picture note carries the day id
    - `tests/e2e/notes/love-notes-reply.spec.ts:534`: bar is gone after the send
  - `tests/e2e/notes/love-notes-reply.spec.ts:566` (e2e) [P0] a picture with no text shows its box on both sides
    - `tests/e2e/notes/love-notes-reply.spec.ts:585`: a picture-only note is stored with the day id
  - `src/components/love-notes/__tests__/NoteReply.test.tsx:42` (component) shows the question and both picks, the own one as "You" and the partner by name
    - `src/components/love-notes/__tests__/NoteReply.test.tsx:46`: bar text includes "Replying to today's question"
  - `tests/unit/stores/signOutClearsAccountState.test.ts:596` (unit) %s resets every account field
    - `tests/unit/stores/signOutClearsAccountState.test.ts:619`: clearAuth and setAuthUser(null) reset noteReplyDraft (the bar's state) to null in the composed store
  - `src/components/love-notes/__tests__/MessageInput.test.tsx:112` (component) the X stops replying
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:119`: draft cleared
    - `src/components/love-notes/__tests__/MessageInput.test.tsx:120`: with no draft the bar is not rendered

---

#### NOTES-19 (P2): A reply shows a question box above its bubble with the date, question and both picks as "You" and the partner's name; tapping it opens Daily for today's question or Past questions for an earlier one. Back returns to the same place with any half-written note still in the box; a reply whose question no longer exists shows as an ordinary note.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Playwright covers the box contents on both sides, both tap destinations, the kept scroll place and the kept draft; the missing-question case is covered by the store test plus the component render.
- **Stated behaviours:**
  - ✅ A reply shows a question box with the date, the question and both picks as "You" and the partner's name
  - ✅ The box sits above the note's bubble
  - ✅ Tapping the box of today's question opens Daily
  - ✅ Tapping the box of an earlier question opens Past questions at that day
  - ✅ Back returns to Love Notes at the same place
  - ✅ A half-written note (text and picture) is still in the box after Back
  - ✅ A reply whose question no longer exists shows as an ordinary note
- **Tests:**
  - `tests/e2e/notes/love-notes-reply.spec.ts:311` (e2e) [P0] a note sent after X has no box in either thread; a reply shows its box live, by side, after a reload and twice
    - `tests/e2e/notes/love-notes-reply.spec.ts:339`: sender sees the box (expectBox: date line 250, question 251, "You: ..." 252, partner name 253)
    - `tests/e2e/notes/love-notes-reply.spec.ts:340`: partner sees the box from their side
  - `src/components/love-notes/__tests__/NoteReply.test.tsx:201` (component) sits above the bubble, with the note text in the bubble
    - `src/components/love-notes/__tests__/NoteReply.test.tsx:212`: the box precedes the bubble in the note
  - `tests/e2e/notes/love-notes-reply-open.spec.ts:165` (e2e) [P0] today's box opens Daily with the reveal, and Back shows Love Notes
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:173`: URL is /daily after the tap
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:179`: the reveal shows
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:183`: Back returns to /notes
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:185`: the tapped box is visible again
  - `tests/e2e/notes/love-notes-reply-open.spec.ts:188` (e2e) [P0] an earlier day's box inside the first page opens Past questions at its row, and Back shows Love Notes
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:196`: URL is /partner/history
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:198`: that day's row is visible
    - `tests/e2e/notes/love-notes-reply-open.spec.ts:199`: and in the viewport
  - `tests/e2e/notes/love-notes-back-to-reply.spec.ts:244` (e2e) [P0] Back from Daily: today's reply is where it was, not the newest notes
    - `tests/e2e/notes/love-notes-back-to-reply.spec.ts:258`: the reply is at the same position after Back
    - `tests/e2e/notes/love-notes-back-to-reply.spec.ts:259`: the thread is not at the newest notes
  - `tests/e2e/notes/love-notes-kept-draft.spec.ts:133` (e2e) [P0] today's box opens Daily, and Back finds the same text and picture
    - `tests/e2e/notes/love-notes-kept-draft.spec.ts:152`: draft kept (expectDraftKept: text at 126, picture preview at 127)
  - `tests/unit/stores/notesSlice.reply.test.ts:598` (unit) a day the server no longer gives the reader makes an ordinary note, read once
    - `tests/unit/stores/notesSlice.reply.test.ts:607`: the note keeps its text and gets no box (replyDay null)
    - `tests/unit/stores/notesSlice.reply.test.ts:609`: no error is raised
  - `src/components/love-notes/__tests__/NoteReply.test.tsx:216` (component) shows no box for %s
    - `src/components/love-notes/__tests__/NoteReply.test.tsx:223`: a note whose day is gone renders no question box
    - `src/components/love-notes/__tests__/NoteReply.test.tsx:224`: its text still shows

---

#### NOTES-20 (P1): The bin beside any sent note, the person's own or the partner's, opens "Remove this message?"; "Remove for me" takes it out of this person's history only, the partner keeps theirs and is not told, and it cannot be undone. It needs a connection; offline or on failure the note stays and the reason shows in the dialog.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Behaviour is covered at component, store, database and (offline) browser level, but the two quoted strings are never asserted and no browser test removes a note while online.
- **Stated behaviours:**
  - ✅ The bin shows beside a sent note of the person's own and of the partner's, and opens the confirmation
  - ❌ The dialog is titled "Remove this message?"
  - ❌ The confirming button reads "Remove for me"
  - ✅ Confirming takes the note out of this person's history only
  - ✅ The partner keeps their copy
  - ✅ The partner is not told (cannot read what was removed)
  - ✅ It cannot be undone
  - ✅ Offline it is refused: the note stays and the reason shows in the dialog
  - ✅ On failure the note stays and the reason shows in the dialog
- **Tests:**
  - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:95` (component) offers removal on a message the partner sent, not just your own
    - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:105`: the bin on a partner note asks for removal
  - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:154` (component) states that the partner keeps their copy
    - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:160`: dialog says the partner keeps their copy
    - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:161`: dialog says it cannot be undone
  - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:474` (component) shows the actual reason rather than advice that cannot work
    - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:493`: the failure reason shows in the dialog alert
  - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:497` (component) keeps the dialog open and explains itself when the removal fails
    - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:514`: an alert shows
    - `src/components/love-notes/__tests__/NoteRemoval.test.tsx:515`: the dialog stays open
  - `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx:231` (component) a sent note still goes through removeNote, leaving the failed one alone
    - `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx:236`: dialog for a sent note says the partner keeps their copy
    - `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx:241`: one removal row is written for this user and note
    - `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx:242`: the note leaves this person's thread
  - `tests/e2e/offline/needs-a-connection.spec.ts:528` (e2e) [P1] removing a note is refused in the dialog, and the note never leaves the list
    - `tests/e2e/offline/needs-a-connection.spec.ts:556`: the bin on a partner note opens the dialog
    - `tests/e2e/offline/needs-a-connection.spec.ts:562`: offline reason shows in the dialog
    - `tests/e2e/offline/needs-a-connection.spec.ts:566`: no write request was sent
    - `tests/e2e/offline/needs-a-connection.spec.ts:568`: dialog stays open
    - `tests/e2e/offline/needs-a-connection.spec.ts:569`: the note is still in the thread
    - `tests/e2e/offline/needs-a-connection.spec.ts:580`: no removal row was stored
  - `supabase/tests/database/17_love_note_removals.sql:158` (api) LNR-DB-007: the partner still reads the note, content and image intact
    - `supabase/tests/database/17_love_note_removals.sql:150`: the remover no longer reads the note
    - `supabase/tests/database/17_love_note_removals.sql:190`: the partner cannot read which notes were removed
    - `supabase/tests/database/17_love_note_removals.sql:271`: a removal cannot be deleted, so there is no undo
    - `supabase/tests/database/17_love_note_removals.sql:212`: a note the partner sent can be removed
  - `tests/unit/stores/notesSlice.removal.test.ts:353` (unit) puts the note back when the write fails
    - `tests/unit/stores/notesSlice.removal.test.ts:362`: the removal rejects
    - `tests/unit/stores/notesSlice.removal.test.ts:366`: the note is back in its place
- **Gaps:**
  - Missing: No test asserts the dialog title "Remove this message?"
  - Missing: No test asserts the button label "Remove for me" (tests press it by test id)
- **Recommendation:** (e2e) Given a partner note in the thread and a connection, when the bin is tapped, then a dialog titled "Remove this message?" shows a "Remove for me" button; when it is tapped, then the note leaves this thread, a removal row exists, and the partner's session still shows the note.

---

#### NOTES-21 (P1): While Love Notes is on screen and visible, notes are marked read on the server and the app icon's badge is cleared: on opening, on coming back to the app, when a new partner note arrives, and when the connection returns. The badge number is the count of partner notes newer than the last time the screen was open.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The browser test proves the server marker and the count; each trigger and the hidden-screen rule are hook unit tests; the count rule is also asserted in pgTAP. The badge clear is native-only and covered by a unit test with the badge plugin mocked. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ Opening Love Notes marks notes read on the server
  - ❌ Marking read clears the app icon badge (iOS shell)
  - ✅ Nothing is marked while the screen is not visible
  - ✅ It marks again on coming back to the app
  - ✅ It marks when a new partner note arrives
  - ✅ It marks when the connection returns
  - ✅ The badge number counts partner notes newer than the last time the screen was open
- **Tests:**
  - `tests/e2e/notes/love-notes-read-marker.spec.ts:25` (e2e) [P1] 3.8-E2E-001 opening Love Notes writes the marker, and the next partner note counts as one
    - `tests/e2e/notes/love-notes-read-marker.spec.ts:78`: a marker row exists after opening
    - `tests/e2e/notes/love-notes-read-marker.spec.ts:79`: it is later than the unread note
    - `tests/e2e/notes/love-notes-read-marker.spec.ts:91`: the next partner note is the only unread one
  - `src/hooks/__tests__/useLoveNotesReadMarker.test.ts:60` (unit) marks once on mount, whatever the list holds
    - `src/hooks/__tests__/useLoveNotesReadMarker.test.ts:63`: one mark on opening
  - `src/hooks/__tests__/useLoveNotesReadMarker.test.ts:66` (unit) does not mark on mount when the document is hidden
    - `src/hooks/__tests__/useLoveNotesReadMarker.test.ts:71`: no mark while hidden
  - `src/hooks/__tests__/useLoveNotesReadMarker.test.ts:74` (unit) marks again when the document becomes visible, not when it hides
    - `src/hooks/__tests__/useLoveNotesReadMarker.test.ts:81`: one mark on return to the app
  - `src/hooks/__tests__/useLoveNotesReadMarker.test.ts:84` (unit) marks when a new partner note arrives on screen
    - `src/hooks/__tests__/useLoveNotesReadMarker.test.ts:92`: one mark for the new partner note
  - `src/hooks/__tests__/useLoveNotesReadMarker.test.ts:190` (unit) marks again when the connection returns
    - `src/hooks/__tests__/useLoveNotesReadMarker.test.ts:196`: one mark on the online event
  - `src/services/__tests__/loveNotesReadService.test.ts:37` (unit) clears the badge and writes the marker
    - `src/services/__tests__/loveNotesReadService.test.ts:40`: badge cleared
    - `src/services/__tests__/loveNotesReadService.test.ts:41`: mark_love_notes_read called once
  - `supabase/tests/database/37_love_notes_read_markers.sql:137` (api) MARKER-014: only notes newer than the marker count
    - `supabase/tests/database/37_love_notes_read_markers.sql:154`: a note after the marker counts
    - `supabase/tests/database/37_love_notes_read_markers.sql:128`: notes the user sent never count
- **Gaps:**
  - Missing: Marking read clears the app icon badge (iOS shell): The only test replaces the iPhone badge plugin with a mock and asserts the mock was called; nothing runs the native badge code (no simulator script or native test opens Love Notes and reads the app icon's badge).

---

#### NOTES-22 (P2): A note's picture shows from the phone if already saved (so it works offline), otherwise it is downloaded and saved; after repeated failures it says "Failed to load image". Tapping a picture opens it full screen on a dark background, closed by the X, a tap outside, or Escape; there is no zoom.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Saved, downloaded and failed pictures are proven in the browser and the viewer's open and three ways to close in component tests, but the dark background and the absence of zoom are never asserted.
- **Stated behaviours:**
  - ✅ A picture already saved on the phone shows from there, offline included
  - ✅ A picture not saved is downloaded and saved
  - ✅ After repeated failures it says "Failed to load image"
  - ✅ Tapping a picture opens it full screen
  - ❌ The full-screen view has a dark background
  - ✅ It closes by the X
  - ✅ It closes by a tap outside the picture
  - ✅ It closes by Escape
  - ❌ There is no zoom
- **Tests:**
  - `tests/e2e/offline/love-notes-offline-copy.spec.ts:71` (e2e) [P1] a thread loaded online is listed offline after a reload, image included
    - `tests/e2e/offline/love-notes-offline-copy.spec.ts:113`: the picture was saved on the device
    - `tests/e2e/offline/love-notes-offline-copy.spec.ts:134`: offline, the picture is visible
    - `tests/e2e/offline/love-notes-offline-copy.spec.ts:135`: it is drawn from a local blob
    - `tests/e2e/offline/love-notes-offline-copy.spec.ts:136`: and decodes
  - `tests/e2e/notes/love-notes-saved-pictures.spec.ts:369` (e2e) [P0] shows the loading box until the download lands, then the picture
    - `tests/e2e/notes/love-notes-saved-pictures.spec.ts:396`: the picture shows once downloaded
    - `tests/e2e/notes/love-notes-saved-pictures.spec.ts:398`: and is saved on the device
  - `tests/e2e/notes/love-notes-saved-pictures.spec.ts:405` (e2e) [P0] ends on the error box when the download and the signed URL both fail
    - `tests/e2e/notes/love-notes-saved-pictures.spec.ts:422`: the error box shows
    - `tests/e2e/notes/love-notes-saved-pictures.spec.ts:423`: after more than one refused attempt
  - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:292` (component) should show error state when image fails to load
    - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:300`: the error box reads "Failed to load image"
  - `src/components/love-notes/__tests__/NoteReply.test.tsx:170` (component) on a picture reply, the box opens the day and the picture still opens the viewer
    - `src/components/love-notes/__tests__/NoteReply.test.tsx:188`: tapping the picture opens the real full-screen viewer
  - `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx:76` (component) closes when the close button is clicked
    - `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx:84`: X closes
  - `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx:87` (component) closes when the backdrop is clicked
    - `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx:94`: a tap outside closes
  - `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx:109` (component) closes on Escape
    - `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx:116`: Escape closes
- **Gaps:**
  - Missing: No test asserts the full-screen view's dark background
  - Missing: No test asserts there is no zoom (no control and no double-tap or pinch zoom)
  - Missing: No browser test opens and closes the full-screen picture
- **Considered and rejected:**
  - `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:539` should open full-screen viewer when image is clicked: FullScreenImageViewer is replaced by a mock in this file (line 81), so it shows only that the tap sets the open flag, not that the viewer shows.
- **Recommendation:** (e2e) Given a note with a saved picture, when the picture is tapped, then a full-screen viewer shows over a dark backdrop with no zoom control and a double tap does not change the picture's size; when the X, the backdrop or Escape is used, then it closes.

---

#### NOTES-23 (P0): Signing out clears the thread, half-written note, reply bar and photo list from the screen, and deletes the saved thread, saved photo list and all saved pictures for that account. Unsent text notes stay and are sent when that account signs in again.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Clearing and deleting are proven on the composed store with a real IndexedDB, and the browser test confirms the thread empties, but nothing proves the unsent-note queue survives the sign-out deletes.
- **Stated behaviours:**
  - ✅ Sign-out clears the thread
  - ✅ Sign-out clears the half-written note (text and picture)
  - ✅ Sign-out clears the reply bar
  - ✅ Sign-out clears the photo list
  - ✅ Sign-out deletes the saved thread from the device
  - ✅ Sign-out deletes the saved photo list from the device
  - ✅ Sign-out deletes all saved pictures for that account
  - ❌ Unsent text notes stay on the device through sign-out
  - ✅ They are sent when that account signs in again
- **Tests:**
  - `tests/unit/stores/signOutClearsAccountState.test.ts:475` (unit) clears the love-notes chat
    - `tests/unit/stores/signOutClearsAccountState.test.ts:481`: notes is empty after clearAuth
  - `tests/unit/stores/signOutClearsAccountState.test.ts:484` (unit) clears photos and interactions
    - `tests/unit/stores/signOutClearsAccountState.test.ts:488`: photos is empty after clearAuth
  - `tests/unit/stores/signOutClearsAccountState.test.ts:596` (unit) %s resets every account field
    - `tests/unit/stores/signOutClearsAccountState.test.ts:619`: noteReplyDraft, noteComposerText, noteComposerImage, notes and photos (EXPECTED_RESET, lines 78-93) are reset
  - `tests/unit/stores/signOutClearsAccountState.test.ts:931` (unit) deletes the outgoing account's local copies (custom messages and favorites included), cached images and synced moods, and nothing else
    - `tests/unit/stores/signOutClearsAccountState.test.ts:938`: runs the check below after clearAuth
    - `tests/unit/stores/signOutClearsAccountState.test.ts:881`: the saved love-notes copy is gone
    - `tests/unit/stores/signOutClearsAccountState.test.ts:884`: the cached picture is gone
    - `tests/unit/stores/signOutClearsAccountState.test.ts:897`: another account's picture stays
  - `tests/unit/services/localCopy.test.ts:106` (unit) deletes every kind of one account, keeping other accounts and moods
    - `tests/unit/services/localCopy.test.ts:123`: the saved photos copy is deleted with the rest
  - `tests/e2e/auth/logout.spec.ts:325` (e2e) [P0] signing out empties the account's notes, photos, moods, events and partner from the store
    - `tests/e2e/auth/logout.spec.ts:423`: after a real sign-out in the browser the store holds no notes (a note was seeded, line 393) and no photos
  - `src/components/love-notes/__tests__/MessageInput.keptDraft.test.tsx:176` (component) shows an empty composer for the next account after sign-out
    - `src/components/love-notes/__tests__/MessageInput.keptDraft.test.tsx:194`: the text box is empty
    - `src/components/love-notes/__tests__/MessageInput.keptDraft.test.tsx:195`: no picture preview
  - `tests/unit/stores/notesSlice.queueStaleSession.test.ts:132` (unit) account switch: A's queued rows send when A signs back in
    - `tests/unit/stores/notesSlice.queueStaleSession.test.ts:138`: A's three queued notes reach the server once A is back
    - `tests/unit/stores/notesSlice.queueStaleSession.test.ts:143`: A's queue is then empty
- **Gaps:**
  - Missing: No test runs the real sign-out (clearAuth and its deletes) with a note waiting in the send queue and checks the note is still there afterwards
  - Missing: No browser test seeds the saved thread and photo list before the log out (the "copies: 0" check at tests/e2e/auth/logout.spec.ts:494 covers them only by absence), and none reads the saved-pictures store after a log out.
- **Considered and rejected:**
  - `tests/unit/stores/notesSlice.queueStaleSession.test.ts:124` account switch: B never sees or sends A's queued rows: The switch is made with setState (line 117), so sign-out's deletes (deleteAccountData) never run; it shows another account leaves the rows alone, not that sign-out keeps them.
- **Recommendation:** (unit) Given account A with one note in note-queue plus a saved thread and a cached picture, when clearAuth runs and its deletes settle, then listQueuedNotes(A) still returns the note while the love-notes copy and the picture are gone; and when A signs in again and the drain runs, then the note is sent once.

### Photos

#### PHOTO-01 (P1): Opening Photos shows the saved list at once and then refreshes it from the server: both partners' photos, newest first, three per row, with the uploader's initial on each tile and "N photos · shared with <partner>". It shows 20 tiles, adds 20 more per scroll, and ends with "You've reached the end of your memories".

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Every part is asserted in component, unit, database and first-frame browser tests except the wording of the end-of-album message.
- **Stated behaviours:**
  - ✅ Opening Photos shows the saved list at once
  - ✅ It then refreshes the list from the server
  - ✅ Both partners' photos are listed
  - ✅ Newest first
  - ✅ Three per row
  - ✅ The uploader's initial is on each tile
  - ✅ The subtitle reads "N photos · shared with <partner>"
  - ✅ It shows 20 tiles and adds 20 more per scroll
  - ✅ After the last tile an end marker shows
  - ❌ The end marker reads "You've reached the end of your memories"
- **Tests:**
  - `tests/e2e/photos/photos-saved-tiles.spec.ts:123` (e2e) [P0] the dock, the first time since the page loaded
    - `tests/e2e/photos/photos-saved-tiles.spec.ts:134`: from the first frame the grid shows the saved photos with no skeleton, spinner or fade
  - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:294` (component) shows the saved list at once and keeps it when the refresh fails
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:299`: the saved tiles show
  - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:217` (component) asks the store for a fresh read when it opens, and never pages the server itself
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:223`: one list read on opening
  - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:81` (component) renders the title and the count subtitle with the partner name
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:85`: subtitle is "12 photos · shared with Riley"
  - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:108` (component) lays the grid out in three columns at every width
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:112`: grid has three columns
  - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:222` (component) shows the own / partner initial on fill / partner, with sr-only text
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:229`: own tile carries the own initial
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:236`: partner tile carries the partner initial
  - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:226` (component) reveals 20 more tiles per scroll step, then the end of the album
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:229`: 20 tiles at first
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:233`: 40 after one scroll
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:236`: all 45 after the next
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:238`: the end marker is present
  - `tests/unit/services/photoService.listAllPhotos.test.ts:172` (unit) orders newest created_at first, ties by id
    - `tests/unit/services/photoService.listAllPhotos.test.ts:175`: the list is requested newest first
- **Gaps:**
  - Missing: No test asserts the end message's words "You've reached the end of your memories" (only that the marker element is present)
- **Recommendation:** (component) Given an album of 45 photos, when the reader scrolls past the last tile, then the end marker reads "You've reached the end of your memories".

---

#### PHOTO-02 (P1): With nothing saved, grey placeholder tiles show until the list arrives; an empty album says "No photos yet" with an "Upload a photo" button. "Failed to load photos" with "Try Again" shows only when the read fails and nothing is saved; otherwise the saved list stays.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** All four states are rendered and asserted in component tests, but the two quoted error strings are never checked.
- **Stated behaviours:**
  - ✅ With nothing saved, grey placeholder tiles show until the list arrives
  - ✅ An empty album says "No photos yet" with an "Upload a photo" button
  - ✅ The error state with a working retry shows when the read fails and nothing is saved
  - ❌ The error state is headed "Failed to load photos"
  - ❌ Its button reads "Try Again"
  - ✅ When a list is saved, a failed read keeps the saved list and shows no error
- **Tests:**
  - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:292` (component) shows the empty-state header and a skeleton in the grid layout
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:306`: grey pulsing placeholder tiles show while the read is pending
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:310`: the grid replaces them once the list arrives
  - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:259` (component) shows the empty card and no header Upload
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:268`: heading "No photos yet"
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:274`: button "Upload a photo"
  - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:318` (component) shows the header and a kit error card with a working retry
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:323`: error state shows when the read fails with nothing saved
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:326`: the failure text is in the alert
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:333`: retry clears the error state
    - `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:334`: and the list shows
  - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:294` (component) shows the saved list at once and keeps it when the refresh fails
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:299`: saved tiles stay
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:300`: no error state
  - `tests/unit/stores/photosSlice.localCopy.test.ts:241` (unit) a failed server read changes neither the list nor the copy
    - `tests/unit/stores/photosSlice.localCopy.test.ts:252`: the list is unchanged after a failed read
- **Gaps:**
  - Missing: No test asserts the heading "Failed to load photos"
  - Missing: No test asserts the button label "Try Again" (the retry button is pressed by test id)
  - Missing: A browser test does cover the empty state (by test id; its words are checked only in PhotoGallery.kit.test.tsx:268 and 274); no browser test shows the grey placeholders or the error state, which the first-frame specs only list as things that must not appear.
- **Recommendation:** (component) Given no saved photo list and a list read that fails, when Photos opens, then a card headed "Failed to load photos" shows with a "Try Again" button, and pressing it loads the list.

---

#### PHOTO-03 (P1): Upload opens a dialog: choose a JPEG, PNG or WebP up to 25 MB, see a preview with sizes, add an optional caption of up to 500 characters with a countdown, then Upload. The photo is shrunk, saved, appears first in the album, and the dialog closes itself after 3 seconds; it cannot be closed mid-upload.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Opening, preview, ordering after upload, the 3-second close and the mid-upload lock are proven, but the file rules, the caption limit, the sizes and the shrinking are only mocked or never asserted, and no browser test finishes an upload.
- **Stated behaviours:**
  - ✅ Upload opens a dialog with a choose-photo button
  - ✅ A JPEG can be chosen and a preview shows
  - ❌ Only JPEG, PNG or WebP are accepted
  - ❌ Files over 25 MB are refused
  - ❌ The preview shows the sizes
  - ❌ An optional caption of up to 500 characters with a countdown
  - ❌ Upload shrinks the photo before sending
  - ✅ The uploaded photo is saved and appears first in the album
  - ✅ The dialog closes itself 3 seconds after success
  - ✅ The dialog cannot be closed mid-upload
- **Tests:**
  - `tests/e2e/photos/photo-upload.spec.ts:32` (e2e) [P0] 4.4-E2E-001 should open upload modal when upload button clicked
    - `tests/e2e/photos/photo-upload.spec.ts:46`: the dialog opens
    - `tests/e2e/photos/photo-upload.spec.ts:48`: the choose button shows
  - `tests/e2e/photos/photo-upload.spec.ts:51` (e2e) [P0] 4.4-E2E-002 should accept image file for upload
    - `tests/e2e/photos/photo-upload.spec.ts:102`: a chosen JPEG shows its preview
    - `tests/e2e/photos/photo-upload.spec.ts:103`: the Upload button shows
  - `tests/unit/stores/photosSlice.localCopy.test.ts:439` (unit) a confirmed upload prepends to state and the copy, unsigned
    - `tests/unit/stores/photosSlice.localCopy.test.ts:447`: the new photo is first in the list
    - `tests/unit/stores/photosSlice.localCopy.test.ts:448`: and first in the saved copy
  - `src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx:128` (component) closes itself 3 seconds after a successful upload
    - `src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx:135`: still open at 2,999 ms
    - `src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx:138`: closed at 3,000 ms
  - `src/components/shared/__tests__/photoDialogsA11y.test.tsx:228` (component) ignores Escape mid-upload, as the disabled close button does
    - `src/components/shared/__tests__/photoDialogsA11y.test.tsx:239`: the close button is disabled during the upload
    - `src/components/shared/__tests__/photoDialogsA11y.test.tsx:246`: Escape does not close
  - `src/components/shared/__tests__/photoDialogsA11y.test.tsx:401` (component) ignores an outside tap while the upload is in flight
    - `src/components/shared/__tests__/photoDialogsA11y.test.tsx:410`: a tap outside does not close
- **Gaps:**
  - Missing: The real validator is run in the browser with a JPEG and a PNG it accepts, and the database's own type rule is tested with a refused GIF; the dialog refusing another type through the real validator is not tested (PhotoUpload.validation.test.tsx mocks it), and WebP is never tried.
  - Missing: The 25 MB limit is not tested
  - Missing: The sizes shown in the preview are not asserted
  - Missing: The server's 500-character limit is tested on both sides of the boundary; the dialog's own cap on typing and its "N characters remaining" countdown are asserted nowhere (searched for "characters remaining", maxLength and 500 in the dialog's tests).
  - Missing: The real shrinking of the photo is not tested (the compressor is always mocked)
  - Missing: No browser test completes an upload and sees the photo first in the album
- **Considered and rejected:**
  - `src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx:72` says why a picked file was rejected and stays on the select step: validateImageFile is mocked to return the rejection (line 65), so the test shows the dialog prints whatever the validator says, not that the JPEG/PNG/WebP or 25 MB rule exists. No test calls the real imageCompressionService.
  - `src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx:92` online, Upload compresses and uploads as before: compressImage is a mock (line 95); line 116 shows it is called once, not that the photo is made smaller.
- **Recommendation:** (e2e) Given the upload dialog, when a GIF or a file over 25 MB is chosen, then it is refused with the reason; when a PNG is chosen, then the preview shows its size, typing a caption counts down from 500 and stops at 0, and Upload stores a smaller file, shows the photo first in the album and closes the dialog after 3 seconds.

---

#### PHOTO-04 (P1): Upload is refused offline with "You are offline. Photos need a connection to upload.", and at 95% or more of 1 GB of the person's own photos with "Storage nearly full (X%) - delete photos to continue"; from 80% a warning shows. A failed upload shows the error with Retry, which does not create a duplicate.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The offline refusal is proven in the browser and the retry-without-duplicate in service tests, but the storage limits rest on a mocked quota reading and the warning is never seen on screen.
- **Stated behaviours:**
  - ✅ Offline, Upload is refused with "You are offline. Photos need a connection to upload." and nothing is sent
  - ✅ When storage is nearly full the upload is refused with "Storage nearly full (X%) - delete photos to continue"
  - ❌ The refusal starts at exactly 95%, measured against 1 GB of the person's own photos
  - ✅ From 80% a warning is raised
  - ❌ The 80% warning is shown in the dialog
  - ✅ A failed upload shows the error with Retry
  - ✅ Retry does not create a duplicate
- **Tests:**
  - `tests/e2e/offline/needs-a-connection.spec.ts:130` (e2e) [P1] upload is refused before anything is sent
    - `tests/e2e/offline/needs-a-connection.spec.ts:158`: the dialog shows "You are offline. Photos need a connection to upload." (helper at line 64)
    - `tests/e2e/offline/needs-a-connection.spec.ts:162`: no write request went out
    - `tests/e2e/offline/needs-a-connection.spec.ts:164`: no photo row was added
  - `src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx:71` (component) refuses Upload with the offline reason; nothing is compressed or uploaded
    - `src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx:75`: offline sentence shows (constant at line 44)
    - `src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx:78`: no upload call
  - `tests/unit/stores/loaderIdentityGuards.photos.test.ts:585` (unit) uploadPhoto still rejects on a full quota
    - `tests/unit/stores/loaderIdentityGuards.photos.test.ts:588`: at 97% the upload answers with the "Storage nearly full (97%)" refusal
    - `tests/unit/stores/loaderIdentityGuards.photos.test.ts:592`: and the store carries the same error
  - `tests/unit/stores/loaderIdentityGuards.photos.test.ts:601` (unit) uploadPhoto still warns when storage is already near the limit before the upload
    - `tests/unit/stores/loaderIdentityGuards.photos.test.ts:609`: at 85% the store holds a storage warning
  - `src/components/shared/__tests__/photoDialogsA11y.test.tsx:347` (component) the upload failure
    - `src/components/shared/__tests__/photoDialogsA11y.test.tsx:357`: the failure text shows in the dialog alert
  - `src/components/shared/__tests__/photoDialogsA11y.test.tsx:200` (component) keeps focus inside, and Escape working, after an upload fails
    - `src/components/shared/__tests__/photoDialogsA11y.test.tsx:210`: a Retry button is shown and focused after the failure
  - `tests/unit/services/photoService.idempotency.test.ts:227` (unit) a retry under the same key resolves to the first upload
    - `tests/unit/services/photoService.idempotency.test.ts:234`: one row after the retry
    - `tests/unit/services/photoService.idempotency.test.ts:235`: one stored file
    - `tests/unit/services/photoService.idempotency.test.ts:236`: the retry returns the first upload
  - `tests/unit/stores/photosSlice.localCopy.test.ts:451` (unit) a retried upload that resolves to a listed row does not list it twice
    - `tests/unit/stores/photosSlice.localCopy.test.ts:459`: the album lists the photo once
- **Gaps:**
  - Missing: How full storage is (1 GB, the person's own photos) is never computed in a test: checkStorageQuota is mocked everywhere
  - Missing: The 95% boundary is not pinned (only 97% is tried; 94% and 95% are not)
  - Missing: The 80% boundary is not pinned (85% and 87% are tried) and the warning banner in the dialog is never rendered in a test
  - Missing: No browser test covers a failed upload followed by Retry
- **Recommendation:** (unit) Given own photos whose sizes add up to 79%, 80%, 94% and 95% of 1 GB (and a partner with large photos that must not count), when checkStorageQuota and uploadPhoto run, then no warning at 79%, a warning at 80% and 94%, and a refusal at 95%; plus a component test that the dialog shows the warning banner.

---

#### PHOTO-05 (P2): Tapping a tile opens the photo full screen with "Photo X of N", "Your photo" or "Partner photo", the caption and the date. Arrow buttons, arrow keys or a sideways swipe move between photos; a double tap zooms to 2× and allows dragging; a downward swipe, the X or Escape closes it.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Only opening, the "Photo X of N • Your photo" line and Escape are asserted; navigation, zoom, swipes, the X, the caption, the date and the partner label have no test.
- **Stated behaviours:**
  - ✅ Tapping a tile opens the photo full screen
  - ✅ It shows "Photo X of N" and "Your photo" for an own photo
  - ❌ It shows "Partner photo" for the partner's photo
  - ❌ It shows the caption and the date
  - ❌ Arrow buttons move between photos
  - ❌ Arrow keys move between photos
  - ❌ A sideways swipe moves between photos
  - ❌ A double tap zooms to 2× and allows dragging
  - ❌ A downward swipe closes it
  - ❌ The X closes it
  - ✅ Escape closes it
- **Tests:**
  - `tests/e2e/photos/photo-gallery.spec.ts:47` (e2e) [P0] 4.3-E2E-003 should open photo viewer when photo clicked
    - `tests/e2e/photos/photo-gallery.spec.ts:97`: the viewer opens on a tile tap
  - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:347` (component) is handed the whole album by the gallery, not just the revealed tiles
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:354`: position reads "Photo 4 of 25 • Your photo"
  - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:130` (component) drops the photo from the grid and the count, and shows the next photo
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:145`: position reads "Photo 2 of 2 • Your photo"
  - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:100` (component) closes on Escape from inside the viewer
    - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:116`: Escape closes the viewer
- **Gaps:**
  - Missing: "Partner photo" on the partner's photo is not asserted
  - Missing: The caption and the date in the viewer are not asserted
  - Missing: Moving between photos with the arrow buttons is not tested
  - Missing: Moving with the arrow keys is not tested
  - Missing: The sideways swipe is not tested
  - Missing: Double-tap zoom to 2× and dragging are not tested
  - Missing: Closing by a downward swipe is not tested
  - Missing: Closing by the X is not tested
- **Considered and rejected:**
  - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:119` suspends arrow-key navigation while the delete confirmation is open: It only shows the arrow key does nothing while the dialog is open (lines 132-133); no test shows an arrow key or button moving to another photo.
  - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:283` makes the viewer controls inert while the delete confirmation is open: Asserts Close, Previous and Next are disabled under the dialog (lines 297-304); none of them is pressed to close or move.
- **Recommendation:** (e2e) Given an album with an own and a partner photo, when a tile is tapped, then the viewer shows "Photo 1 of 2", "Partner photo" or "Your photo", the caption and the date; the arrow buttons, arrow keys and a sideways swipe each move to the other photo; a double tap makes the photo twice as large and a drag moves it; and a downward swipe and the X each close it.

---

#### PHOTO-06 (P2): A photo's picture shows from the phone if saved, otherwise it is downloaded and saved. Offline and unsaved, the tile says "Not saved on this device" and the viewer "This photo is not saved on this device"; a failed download shows "Failed to load photo" with Retry, retries itself after 2, 10 and 30 seconds, and loads when the connection returns.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Saved, downloaded, offline and failed states are proven across browser, component and hook tests; only the three retry delays are not fixed by any assertion.
- **Stated behaviours:**
  - ✅ A saved photo shows from the phone
  - ✅ An unsaved photo is downloaded and saved
  - ✅ Offline and unsaved, the tile says "Not saved on this device"
  - ✅ Offline and unsaved, the viewer says "This photo is not saved on this device"
  - ✅ A failed download shows "Failed to load photo" with Retry, and Retry loads it
  - ✅ A failed download retries itself a fixed number of times, then stops
  - ❌ The self-retries come after 2, 10 and 30 seconds
  - ✅ It loads when the connection returns
- **Tests:**
  - `tests/e2e/offline/photos-offline.spec.ts:78` (e2e) [P1] after one online session every photo is listed and every image shows offline
    - `tests/e2e/offline/photos-offline.spec.ts:118`: offline, each tile shows its picture
    - `tests/e2e/offline/photos-offline.spec.ts:126`: the viewer picture is drawn from a local blob
    - `tests/e2e/offline/photos-offline.spec.ts:127`: and decodes
  - `tests/e2e/photos/photos-saved-tiles.spec.ts:231` (e2e) [P0] shows the loading placeholder until the download lands, then the photo
    - `tests/e2e/photos/photos-saved-tiles.spec.ts:258`: the photo shows once downloaded
    - `tests/e2e/photos/photos-saved-tiles.spec.ts:260`: and is saved on the device
  - `tests/e2e/photos/photos-saved-tiles.spec.ts:267` (e2e) [P0] shows "Not saved on this device" offline
    - `tests/e2e/photos/photos-saved-tiles.spec.ts:301`: the placeholder shows offline
    - `tests/e2e/photos/photos-saved-tiles.spec.ts:302`: it reads "Not saved on this device"
  - `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx:158` (component) unavailable: the "not saved on this device" placeholder
    - `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx:164`: the viewer reads "This photo is not saved on this device"
  - `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx:125` (component) error: "Failed to load photo"; Retry loads again and shows the image
    - `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx:135`: the viewer reads "Failed to load photo"
    - `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx:142`: Retry asks for the picture again
    - `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx:143`: and the picture shows
  - `tests/unit/hooks/usePhotoImage.test.ts:378` (unit) stops retrying on its own after the last delay, and a retryKey starts again
    - `tests/unit/hooks/usePhotoImage.test.ts:394`: one retry per configured delay
    - `tests/unit/hooks/usePhotoImage.test.ts:400`: no retry after the last one
  - `tests/unit/hooks/usePhotoImage.test.ts:196` (unit) tries again when the connection returns
    - `tests/unit/hooks/usePhotoImage.test.ts:206`: the picture loads on the online event
  - `tests/e2e/offline/photos-offline.spec.ts:137` (e2e) [P1] with storage refused, the oldest image is left out and shows a placeholder offline
    - `tests/e2e/offline/photos-offline.spec.ts:199`: the viewer shows its not-saved placeholder offline
- **Gaps:**
  - Missing: The 2, 10 and 30 second delays are not pinned: the tests read the delays from the source constant ERROR_RETRY_DELAYS_MS, so they pass with any values
- **Recommendation:** (unit) Given a download that keeps failing, when 1,999 ms pass, then no retry; at 2,000 ms one retry; 10,000 ms later a second; 30,000 ms later a third; and none after that (delays written as numbers in the test).

---

#### PHOTO-07 (P1): Only the person's own photos show a bin in the viewer; "Delete Photo?" warns it is permanent. It needs a connection, with the reason shown in the dialog offline; on failure the dialog stays with "Failed to delete photo. Please try again."; on success the photo leaves the album and the phone, and the viewer moves on or closes.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Offline, failure and success paths are asserted, but nothing checks that a partner's photo has no bin or that the dialog states the delete is permanent.
- **Stated behaviours:**
  - ✅ An own photo shows a bin in the viewer that opens "Delete Photo?"
  - ❌ The partner's photo shows no bin
  - ❌ The dialog warns the delete is permanent
  - ✅ Offline, the delete is refused with the reason in the dialog and the photo stays
  - ✅ On failure the dialog stays with "Failed to delete photo. Please try again."
  - ✅ On success the photo leaves the album
  - ✅ On success the photo leaves the phone (saved list and saved picture)
  - ✅ On success the viewer moves on to another photo, or closes when none is left
- **Tests:**
  - `tests/e2e/offline/needs-a-connection.spec.ts:170` (e2e) [P1] delete is refused and the confirmation stays open
    - `tests/e2e/offline/needs-a-connection.spec.ts:223`: the bin on an own photo opens "Delete Photo?"
    - `tests/e2e/offline/needs-a-connection.spec.ts:230`: the offline reason shows in the dialog
    - `tests/e2e/offline/needs-a-connection.spec.ts:234`: no write request went out
    - `tests/e2e/offline/needs-a-connection.spec.ts:236`: the dialog stays open
    - `tests/e2e/offline/needs-a-connection.spec.ts:237`: the photo is still shown
    - `tests/e2e/offline/needs-a-connection.spec.ts:239`: the photo row still exists
  - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:335` (component) keeps the confirmation open with an alert, and focus inside it
    - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:347`: the alert reads "Failed to delete photo. Please try again."
    - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:349`: it is inside the still-open dialog
    - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:350`: the photo is still shown
  - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:398` (component) refuses before any request: the dialog stays open with the offline reason
    - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:409`: the alert reads "You are offline. Photos need a connection to delete."
    - `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx:413`: no delete was sent
  - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:130` (component) drops the photo from the grid and the count, and shows the next photo
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:139`: the photo is gone from the grid
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:141`: the count drops
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:144`: the viewer shows the next photo
  - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:165` (component) closes the viewer and shows the empty state when the only photo is deleted
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:172`: the viewer closes
    - `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx:173`: the empty state shows
  - `tests/unit/stores/photosSlice.localCopy.test.ts:491` (unit) a confirmed delete removes the row from state and copy and deletes its cached image
    - `tests/unit/stores/photosSlice.localCopy.test.ts:500`: gone from the list
    - `tests/unit/stores/photosSlice.localCopy.test.ts:501`: gone from the saved copy
    - `tests/unit/stores/photosSlice.localCopy.test.ts:502`: its saved picture is deleted
- **Gaps:**
  - Missing: No test opens the partner's photo and checks the bin is absent
  - Missing: No test asserts the dialog's warning that the delete is permanent ("This photo will be permanently deleted. This action cannot be undone.")
  - Missing: No browser test deletes a photo while online
- **Recommendation:** (component) Given the viewer open on a partner's photo, then no "Delete photo" button exists; given it open on an own photo, when the bin is tapped, then the "Delete Photo?" dialog says the photo will be permanently deleted and cannot be undone.

---

#### PHOTO-08 (P2): After each successful list refresh the app downloads every photo not yet saved, newest first, so the album works offline even if never opened. It stops when offline, and on mobile data waits for Wi-Fi unless allowed. When the phone refuses more storage it drops the oldest saved photo pictures, never love-note pictures.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** This is background logic, and each rule (order, offline stop, mobile-data wait and resume, storage refusal, love-note pictures spared) has a unit assertion, with two browser tests confirming the saved result.
- **Stated behaviours:**
  - ✅ After a successful list refresh every unsaved photo is downloaded and saved, newest first
  - ✅ A failed refresh starts no download
  - ✅ It runs from the start-up refresh, without Photos being opened
  - ✅ It stops when the device goes offline, and does not start offline
  - ✅ On mobile data it waits, and resumes on Wi-Fi
  - ✅ On mobile data it downloads when the setting allows
  - ✅ When storage is refused it drops the oldest saved photo pictures
  - ✅ It never drops a love-note picture
- **Tests:**
  - `tests/unit/services/photoImageCache.test.ts:137` (unit) downloads and caches every photo image, newest first
    - `tests/unit/services/photoImageCache.test.ts:141`: downloads run in list order, newest first
    - `tests/unit/services/photoImageCache.test.ts:142`: each is saved
  - `tests/unit/stores/photosSlice.localCopy.test.ts:171` (unit) requests the image fill for the account session
    - `tests/unit/stores/photosSlice.localCopy.test.ts:173`: a successful list load requests the download run once
  - `tests/unit/services/photoImageCache.test.ts:201` (unit) stops when the device goes offline
    - `tests/unit/services/photoImageCache.test.ts:210`: only one download after going offline
  - `tests/unit/services/photoImageCache.test.ts:609` (unit) resumes when the connection changes to Wi-Fi
    - `tests/unit/services/photoImageCache.test.ts:614`: nothing downloads on mobile data
    - `tests/unit/services/photoImageCache.test.ts:622`: everything is saved after the switch to Wi-Fi
  - `tests/unit/services/photoImageCache.test.ts:572` (unit) downloads on mobile data once the setting is on
    - `tests/unit/services/photoImageCache.test.ts:579`: all photos saved on mobile data with the setting on
  - `tests/unit/services/photoImageCache.test.ts:260` (unit) drops the oldest older cached photo image first, then retries
    - `tests/unit/services/photoImageCache.test.ts:270`: the two oldest saved photo pictures are dropped, oldest first
  - `tests/unit/services/photoImageCache.test.ts:288` (unit) never drops a newer photo image or a love-note image
    - `tests/unit/services/photoImageCache.test.ts:301`: nothing is dropped
    - `tests/unit/services/photoImageCache.test.ts:303`: the love-note picture is still saved
  - `tests/e2e/offline/photos-offline.spec.ts:137` (e2e) [P1] with storage refused, the oldest image is left out and shows a placeholder offline
    - `tests/e2e/offline/photos-offline.spec.ts:174`: with room for two, the newest two are saved and the oldest is not
    - `tests/e2e/offline/photos-offline.spec.ts:195`: offline the oldest shows its placeholder

---

#### PHOTO-09 (P3): Settings shows a Photos row and page only where the browser reports the connection type. The page offers "Wi-Fi only" (the default) or "Any connection", saved on the tap, kept per device and across sign-out; choosing "Any connection" resumes a waiting download.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** The row's availability, the default, saving on the tap, persistence through sign-out and the resumed download are each asserted, with a browser test of the main path.
- **Stated behaviours:**
  - ✅ Settings shows a Photos row where the browser reports the connection type
  - ✅ No row and no page where it does not
  - ✅ The page offers "Wi-Fi only" (the default) and "Any connection"
  - ✅ A choice is saved on the tap
  - ✅ The choice is kept on the device across page loads
  - ✅ The choice is kept across sign-out
  - ✅ Choosing "Any connection" resumes a waiting download
- **Tests:**
  - `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx:98` (component) shows "Photos, Wi-Fi only" in Preferences when the phone reports its connection
    - `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx:102`: the row is present and named
    - `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx:103`: it is the Photos row
  - `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx:109` (component) has no Photos row, and no Preferences group, with %s
    - `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx:116`: no row without a reported connection type
  - `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx:153` (component) sends a page this phone cannot use back to the top page
    - `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx:159`: no choices are shown
    - `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx:161`: the address goes back to /settings
  - `tests/e2e/settings/settings-stack.spec.ts:43` (e2e) [P0] should push Photos as one history entry, save an offline choice and show it on the row after back
    - `tests/e2e/settings/settings-stack.spec.ts:57`: the row shows
    - `tests/e2e/settings/settings-stack.spec.ts:69`: "Wi-Fi only" is checked by default
    - `tests/e2e/settings/settings-stack.spec.ts:70`: "Any connection" is not
    - `tests/e2e/settings/settings-stack.spec.ts:86`: the tapped choice is checked
    - `tests/e2e/settings/settings-stack.spec.ts:87`: and stored on the device
    - `tests/e2e/settings/settings-stack.spec.ts:100`: the row shows the new choice
  - `src/components/Settings/__tests__/PhotosPage.test.tsx:70` (component) saves a choice on change, moving the check, and can change it back
    - `src/components/Settings/__tests__/PhotosPage.test.tsx:76`: stored on the tap
    - `src/components/Settings/__tests__/PhotosPage.test.tsx:77`: and read back
  - `tests/unit/stores/signOutClearsAccountState.test.ts:1053` (unit) keeps the device's photo download choice across sign-out
    - `tests/unit/stores/signOutClearsAccountState.test.ts:1063`: the stored choice survives clearAuth
  - `tests/unit/services/photoImageCache.test.ts:625` (unit) resumes when the setting is turned on
    - `tests/unit/services/photoImageCache.test.ts:629`: nothing downloads while waiting on mobile data
    - `tests/unit/services/photoImageCache.test.ts:633`: all photos are saved once the setting is turned on
  - `tests/unit/services/photoDownloadPreference.test.ts:42` (unit) reads the saved choice on a new page load
    - `tests/unit/services/photoDownloadPreference.test.ts:45`: a fresh load reads the stored choice

---

#### PHOTO-10 (P0): The server lets a person see their own and their linked partner's photos, add photos only as themselves, and delete only their own; photos cannot be edited. Captions are capped at 500 characters, types at JPEG, PNG and WebP, files at 10 MB, and each file sits in its uploader's own folder.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The table rules have allowed and denied cases in pgTAP and the caption and type caps are checked through the API, but the 10 MB cap and the own-folder rule for uploads have no test.
- **Stated behaviours:**
  - ✅ A person sees their own and their linked partner's photos, and no one else's
  - ✅ A person can add a photo as themselves and not as their partner
  - ✅ A person can delete their own photo and not their partner's
  - ✅ Photos cannot be edited (no update rule exists)
  - ✅ Captions are capped at 500 characters
  - ✅ Types are capped at JPEG, PNG and WebP
  - ❌ Files are capped at 10 MB
  - ❌ Each file sits in its uploader's own folder (uploads refused elsewhere)
  - ✅ Overwriting a stored file is limited to the uploader's own folder
- **Tests:**
  - `supabase/tests/database/30_photos_and_users_rls.sql:124` (api) PHO-DB-009: a partner sees their own photos and their partner's, not an outsider's
    - `supabase/tests/database/30_photos_and_users_rls.sql:185`: the partner sees the same pair
    - `supabase/tests/database/30_photos_and_users_rls.sql:196`: an outsider sees only their own
  - `supabase/tests/database/30_photos_and_users_rls.sql:138` (api) PHO-DB-011: a user cannot insert a photo as their partner
    - `supabase/tests/database/30_photos_and_users_rls.sql:130`: an insert as oneself succeeds
  - `supabase/tests/database/30_photos_and_users_rls.sql:165` (api) PHO-DB-015: the partner's photo survives a delete attempt
    - `supabase/tests/database/30_photos_and_users_rls.sql:148`: deleting an own photo succeeds
    - `supabase/tests/database/30_photos_and_users_rls.sql:153`: and it is gone
  - `supabase/tests/database/30_photos_and_users_rls.sql:49` (api) PHO-DB-001: photos carries exactly the three expected policies (one SELECT, no UPDATE)

  - `tests/api/check-error-write-boundaries.spec.ts:94` (api) [P2] DW38-API-photo-limit accepts a 500-character caption as the positive boundary control
    - `tests/api/check-error-write-boundaries.spec.ts:122`: a 500-character caption (JPEG type) is accepted
    - `tests/api/check-error-write-boundaries.spec.ts:124`: and stored as sent
  - `tests/api/check-error-write-boundaries.spec.ts:25` (api) [P1] DW38-API-${scenario.table} rejects ${scenario.constraint} without committing a row
    - `tests/api/check-error-write-boundaries.spec.ts:76`: a 501-character caption is refused with 400 (photos case, line 47)
    - `tests/api/check-error-write-boundaries.spec.ts:79`: naming the check constraint
    - `tests/api/check-error-write-boundaries.spec.ts:90`: no row was stored
  - `tests/api/check-constraint-error-mapping.spec.ts:262` (api) [${rejection.priority}] ${rejection.constraint} rejects with an envelope the mapper turns into the generic sentence
    - `tests/api/check-constraint-error-mapping.spec.ts:286`: a GIF type and an over-long caption are each refused (photos cases at lines 216-229)
    - `tests/api/check-constraint-error-mapping.spec.ts:288`: naming valid_mime_type / photos_caption_check
  - `supabase/tests/database/16_photos_storage_update_policy.sql:54` (api) PH-DB-003: the UPDATE policy is scoped to the caller's own folder in the photos bucket
    - `supabase/tests/database/16_photos_storage_update_policy.sql:69`: its check matches
- **Gaps:**
  - Missing: The 10 MB file cap is not tested (nothing reads the bucket's size limit or tries a larger upload)
  - Missing: No test tries to upload, read or delete a stored file in another person's folder; only the overwrite rule's wording is pinned
  - Missing: WebP appears in no test; PNG is accepted only as a set-up insert in browser tests, with no dedicated server test.
- **Considered and rejected:**
  - `supabase/tests/database/16_photos_storage_update_policy.sql:17` PH-DB-001: storage.objects carries exactly the nine expected policies: Compares policy names only; it does not show that the upload, read or delete rules limit a file to its uploader's folder.
- **Recommendation:** (api) Given a signed-in user, when they upload a JPEG into their own folder of the photos bucket, then it succeeds; when they upload into their partner's folder, or upload a file over 10 MB or of type GIF, then Storage refuses it; and the partner can read but not delete the file.

### Getting around, the bell, pushes and updates

#### SHELL-01 (P1): A floating dock at the bottom of every signed-in screen has five buttons: Home, Daily, Love Notes, Photos, Partner. The current one is tinted and shows its name; the Daily flame is filled orange when the couple's streak says today is done, blue when the streak is frozen, and plain otherwise (including with no partner).

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** End-to-end tests assert the five dock buttons, the current-button marking and the orange, blue and plain flame against real streak data; component and unit tests assert the shown name, the tint and the no-partner case.
- **Stated behaviours:**
  - ✅ The dock is on every signed-in screen and holds five buttons in the order Home, Daily, Love Notes, Photos, Partner
  - ✅ The button of the current screen is tinted and shows its name; the others show no name
  - ✅ The Daily flame is filled orange when the couple's streak says today is done
  - ✅ The Daily flame is filled blue when the streak is frozen
  - ✅ The Daily flame is plain otherwise (only one answer in, nothing answered, no streak read)
  - ✅ The Daily flame is plain with no partner, even with a saved streak
- **Tests:**
  - `tests/e2e/navigation/dock.spec.ts:55` (e2e) [P1] should show the dock and the gear without any tap
    - `tests/e2e/navigation/dock.spec.ts:59`: the dock is visible
    - `tests/e2e/navigation/dock.spec.ts:65`: the dock holds exactly five buttons
    - `tests/e2e/navigation/dock.spec.ts:67`: the buttons read Home, Daily, Love Notes, Photos, Partner in order
  - `tests/e2e/navigation/dock.spec.ts:79` (e2e) [P1] should reach each destination in one tap with aria-current following
    - `tests/e2e/navigation/dock.spec.ts:97`: the tapped button becomes the current one
    - `tests/e2e/navigation/dock.spec.ts:103`: the dock stays visible on every view
  - `src/components/Navigation/__tests__/AppNavigation.test.tsx:236` (component) shows the label of the active dock item only
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:239`: the current button shows its name
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:241`: every other dock button shows no name
  - `tests/e2e/daily/daily-dock-flame.spec.ts:79` (e2e) [P0] the partner's answer turns the flame orange on Home with no reload
    - `tests/e2e/daily/daily-dock-flame.spec.ts:114`: plain flame while only one answer is in
    - `tests/e2e/daily/daily-dock-flame.spec.ts:136`: flame turns orange once both answered
    - `tests/e2e/daily/daily-dock-flame.spec.ts:138`: the icon carries the orange (fire) colour
  - `tests/e2e/daily/daily-dock-flame.spec.ts:146` (e2e) [P0] a frozen streak shows a blue flame, never a snowflake, and keeps it offline
    - `tests/e2e/daily/daily-dock-flame.spec.ts:171`: frozen streak gives a blue flame
    - `tests/e2e/daily/daily-dock-flame.spec.ts:173`: the icon carries the blue (cold) colour
  - `src/components/Navigation/__tests__/AppNavigation.flame.test.tsx:100` (component) keeps the plain flame when the partner is known to be null
    - `src/components/Navigation/__tests__/AppNavigation.flame.test.tsx:110`: no flame colour with no partner despite an orange streak
    - `src/components/Navigation/__tests__/AppNavigation.flame.test.tsx:111`: the icon is not filled

---

#### SHELL-02 (P2): The header shows the bell on the left, "My Love" in the middle and the Settings gear on the right. It is hidden on Settings and on Partner's Past questions page, which draw their own bar.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests assert the bell, wordmark and gear and their order; end-to-end tests assert the header is absent on Settings and on Past questions in the running app.
- **Stated behaviours:**
  - ✅ The header shows the bell first (left), the "My Love" wordmark, and the Settings gear last (right)
  - ✅ The header is hidden on Settings, which draws its own bar
  - ✅ The header is hidden on Partner's Past questions page and comes back on leaving it
- **Tests:**
  - `src/components/Navigation/__tests__/AppNavigation.test.tsx:67` (component) shows only the bell, the wordmark and the gear in the top bar
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:71`: the header text is exactly "My Love"
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:72`: the header buttons are the bell then the gear, in that order
  - `src/components/Navigation/__tests__/AppNavigation.test.tsx:112` (component) puts the bell in the left slot on the website, the gear still on the right
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:118`: the bell is the first element of the header row
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:119`: the bell comes before the gear
  - `tests/e2e/navigation/dock.spec.ts:79` (e2e) [P1] should reach each destination in one tap with aria-current following
    - `tests/e2e/navigation/dock.spec.ts:94`: no app header on Settings in the real app
  - `tests/e2e/partner/partner-history.spec.ts:53` (e2e) [P0] See all opens every past question, newest first, 30 at a time
    - `tests/e2e/partner/partner-history.spec.ts:76`: no app header on Past questions in the real app
  - `tests/e2e/partner/partner-history.spec.ts:105` (e2e) [P0] the back arrow and the browser back both return to the Partner page
    - `tests/e2e/partner/partner-history.spec.ts:126`: the header is back on the Partner page
  - `src/components/Navigation/__tests__/AppNavigation.test.tsx:164` (component) hides the header for a page with its own bar, and keeps Partner lit
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:168`: no header when the page has its own bar

---

#### SHELL-03 (P1): Where the screen has a side strip on exactly one side at least 44px wide (the folding iPhone), the dock becomes an icon-only column on that side with Settings as a sixth button. The header gear is replaced by an empty space and page content stops at the strip's edge.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The 44px rule, the six-button icon-only column and the gear spacer are asserted in unit and component tests, and one e2e test confirms the column form appears under an emulated inset. Nothing checks the layout result (content ending at the strip), and the column's side is asserted only as an attribute, never as a measured position.
- **Stated behaviours:**
  - ✅ The column form applies only where exactly one side strip is at least 44px wide (84/0, 0/44 yes; 62/62, 0/32, 0/0 no)
  - ✅ The dock becomes an icon-only column marked for that side
  - ✅ Settings is the sixth button of the column
  - ✅ The header gear is replaced by an empty gear-sized space
  - ❌ Page content stops at the strip's edge
- **Tests:**
  - `src/hooks/__tests__/useSideColumn.test.ts:82` (unit) insets %d/%d give %s
    - `src/hooks/__tests__/useSideColumn.test.ts:91`: the rule: one side at least 44px gives a column, both sides or under 44px gives none
  - `src/hooks/__tests__/useSideColumn.test.ts:123` (unit) reads %d/%d as %s on mount
    - `src/hooks/__tests__/useSideColumn.test.ts:134`: the hook reads the same rule from the measured insets
  - `src/components/Navigation/__tests__/AppNavigation.test.tsx:359` (component) is a column capsule publishing data-dock="column-%s" in a %s column
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:366`: the dock takes the column form
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:367`: the page is marked with the side the column is on
  - `src/components/Navigation/__tests__/AppNavigation.test.tsx:397` (component) keeps one Primary nav of six labelled buttons, Settings last, and only the bell in the header (column %s)
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:403`: six buttons with Settings last
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:406`: the header holds only the bell, no gear
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:413`: the last header cell is a plain span
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:416`: that span is empty
  - `src/components/Navigation/__tests__/AppNavigation.test.tsx:422` (component) shows icons only in the column, the active one (%s) highlighted
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:429`: no button shows a name in the column
    - `src/components/Navigation/__tests__/AppNavigation.test.tsx:433`: the current one is tinted
  - `tests/e2e/partner/partner-history.spec.ts:166` (e2e) [P1] in the ${form} form the dock lights Partner on the history page
    - `tests/e2e/partner/partner-history.spec.ts:189`: with an 84px left inset emulated in a real browser the dock takes the column form
- **Gaps:**
  - Missing: Page content stops at the strip's edge: no test at any level measures a page's content against the column; the rule lives in src/index.css (--dock-left / --dock-right) and nothing asserts the resulting layout
- **Recommendation:** (e2e) Given a phone-size page with an 84px right safe-area inset emulated (CDP Emulation.setSafeAreaInsetsOverride), when Home and Love Notes open, then the right edge of <main>'s content box is at or left of viewport width minus 84px, the dock capsule's box lies inside the 84px strip, and with the inset moved to the left the same holds mirrored.

---

#### SHELL-04 (P1): Each screen has its own address (/, /daily, /notes, /photos, /partner, /partner/history, /settings and its pages). Opening or reloading an address opens that screen, any other address opens Home, and the old /mood address opens Daily and is rewritten to /daily. A newly picked screen opens scrolled to its top.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** End-to-end tests load and reload every address, an unknown address, and /mood, and measure the scroll position after a dock pick.
- **Stated behaviours:**
  - ✅ Each dock screen has its own address (/, /daily, /notes, /photos, /partner) and reloading that address reopens that screen
  - ✅ /settings opens Settings and survives a reload
  - ✅ /partner/history opens Past questions on a direct load
  - ✅ A Settings page address reopens that page on reload and on a direct load
  - ✅ Any other address opens Home
  - ✅ The old /mood address opens Daily and is rewritten to /daily
  - ✅ A newly picked screen opens scrolled to its top
- **Tests:**
  - `tests/e2e/navigation/dock.spec.ts:225` (e2e) [P0] should keep ${view} and its dock button current across a reload
    - `tests/e2e/navigation/dock.spec.ts:234`: the tapped screen has its own address
    - `tests/e2e/navigation/dock.spec.ts:241`: the address is kept after a reload
    - `tests/e2e/navigation/dock.spec.ts:242`: the same screen renders after the reload
    - `tests/e2e/navigation/dock.spec.ts:243`: its dock button is the current one
  - `tests/e2e/navigation/routing.spec.ts:31` (e2e) [P0] should load correct view from direct URL
    - `tests/e2e/navigation/routing.spec.ts:39`: /mood shows Daily
    - `tests/e2e/navigation/routing.spec.ts:46`: the address is rewritten to /daily
  - `tests/e2e/navigation/routing.spec.ts:97` (e2e) [P0] should fallback to home view for unknown routes
    - `tests/e2e/navigation/routing.spec.ts:104`: an unknown address shows Home
  - `tests/e2e/navigation/dock.spec.ts:128` (e2e) [P1] should open each view at its top, not at the scroll the last one left
    - `tests/e2e/navigation/dock.spec.ts:144`: the newly opened screen is at scroll position 0
  - `tests/e2e/partner/partner-history.spec.ts:137` (e2e) [P1] a reload on the history page keeps it, and its arrow lands on /partner without leaving the app
    - `tests/e2e/partner/partner-history.spec.ts:150`: a direct load of /partner/history shows Past questions
    - `tests/e2e/partner/partner-history.spec.ts:152`: Partner stays the current dock button
  - `tests/e2e/settings/settings-stack.spec.ts:170` (e2e) [P0] should stay on Photos across a reload and go back one level from there
    - `tests/e2e/settings/settings-stack.spec.ts:183`: /settings/photos is kept across a reload
    - `tests/e2e/settings/settings-stack.spec.ts:184`: the Photos page renders again

---

#### SHELL-05 (P1): Home is the bottom of the back history: a screen picked from the dock sits directly on top of Home, so Back from any main screen lands on Home. Tapping the button of the screen you are on adds no history step, and if the step back gets no answer within 1 second the chosen screen opens anyway.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** End-to-end tests prove Home is the bottom of the history from every route; unit tests on the real store prove the no-new-step tap and the timed fallback. The fallback test advances the app's own WALK_TIMEOUT_MS constant (1000 ms in src/stores/slices/navigationSlice.ts:126) rather than a literal second. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ A screen picked from the dock sits directly on Home, so Back from any main screen lands on Home (not the screen before)
  - ✅ One more Back from Home leaves the app (nothing of the app is left under Home)
  - ✅ Tapping the button of the screen you are on adds no history step
  - ❌ If the step back gets no answer within the wait (WALK_TIMEOUT_MS, 1000 ms in the source) the chosen screen is landed anyway
- **Tests:**
  - `tests/e2e/navigation/settings-navigation-rules.spec.ts:233` (e2e) [P0] should land on Home from any view reached through the dock, and leave the app on one more back
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:253`: Back after Daily, Notes, Photos lands on Home
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:257`: one more Back leaves the app
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:274`: Back from a dock pick made deep in Settings lands on Home
  - `tests/e2e/navigation/routing.spec.ts:76` (e2e) [P0] should go back to Home, not the previous view, with the browser back button
    - `tests/e2e/navigation/routing.spec.ts:94`: Back from Daily (after Photos) shows Home, current
  - `tests/e2e/navigation/dock.spec.ts:250` (e2e) [P0] should go back to Home, not the previous view, from Settings
    - `tests/e2e/navigation/dock.spec.ts:264`: Back from Settings (opened after Daily) leaves Home current, not Daily
  - `tests/unit/stores/navigationSlice.settingsStack.test.ts:275` (unit) keeps an app-created entry app-created when the same tab is tapped again
    - `tests/unit/stores/navigationSlice.settingsStack.test.ts:281`: history length is unchanged by a second tap on the current screen
    - `tests/unit/stores/navigationSlice.settingsStack.test.ts:282`: the entry keeps its state
  - `tests/unit/stores/navigationSlice.settingsStack.test.ts:285` (unit) does not claim a fresh load's entry when the same tab is tapped
    - `tests/unit/stores/navigationSlice.settingsStack.test.ts:292`: history length is unchanged on a fresh-load entry too
  - `tests/unit/stores/navigationSlice.dockWalk.test.ts:98` (unit) lands the last pick in place when no popstate ever comes, then walks again on the next tap
    - `tests/unit/stores/navigationSlice.dockWalk.test.ts:108`: nothing has landed before the wait ends
    - `tests/unit/stores/navigationSlice.dockWalk.test.ts:112`: after the wait the chosen screen's address is current
    - `tests/unit/stores/navigationSlice.dockWalk.test.ts:113`: its entry sits one step above Home
- **Gaps:**
  - Missing: If the step back gets no answer within the wait (WALK_TIMEOUT_MS, 1000 ms in the source) the chosen screen is landed anyway: The store test swallows the step back, advances a fake clock and asserts the chosen screen is landed, but it advances by the app's own timeout constant, so the 1 second figure is never asserted and any other value would pass.

---

#### SHELL-06 (P1): Settings is a stack of pages: a row opens a page that slides in, has its own address and one back step, and going back restores the previous page's scroll position. Reduce Motion swaps slides for a fade, a large title shrinks into the bar on scroll, and form pages show Cancel instead of the arrow.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** End-to-end tests assert the one-step push, the slide, the Reduce Motion fade, the collapsing title and Cancel on a form; a component test asserts the restored scroll position and the missing arrow.
- **Stated behaviours:**
  - ✅ A row opens a page with its own address as exactly one history step
  - ✅ The opened page slides in
  - ✅ Going back restores the previous page's scroll position
  - ✅ Reduce Motion swaps the slide for a fade
  - ✅ A large title shrinks into the bar on scroll and returns at the top
  - ✅ Form pages show Cancel instead of the back arrow
- **Tests:**
  - `tests/e2e/settings/settings-stack.spec.ts:43` (e2e) [P0] should push Photos as one history entry, save an offline choice and show it on the row after back
    - `tests/e2e/settings/settings-stack.spec.ts:64`: the row opens /settings/photos
    - `tests/e2e/settings/settings-stack.spec.ts:65`: exactly one history step was added
    - `tests/e2e/settings/settings-stack.spec.ts:97`: Back returns to /settings
  - `tests/e2e/settings/settings-stack.spec.ts:132` (e2e) [P1] should slide a pushed page in from the right, and fade it under Reduce Motion
    - `tests/e2e/settings/settings-stack.spec.ts:148`: the pushed page plays the slide animation
    - `tests/e2e/settings/settings-stack.spec.ts:166`: under Reduce Motion it plays the fade instead
  - `tests/e2e/settings/settings-stack.spec.ts:105` (e2e) [P1] should keep the bar stuck to the top and collapse it once the large title scrolls under it
    - `tests/e2e/settings/settings-stack.spec.ts:115`: the bar starts uncollapsed
    - `tests/e2e/settings/settings-stack.spec.ts:121`: the bar collapses once the title scrolls under it
    - `tests/e2e/settings/settings-stack.spec.ts:129`: it uncollapses back at the top
  - `src/components/Settings/__tests__/SettingsStack.test.tsx:235` (component) restores the scroll position the page was left at
    - `src/components/Settings/__tests__/SettingsStack.test.tsx:249`: Back scrolls the previous page to where it was left (340)
  - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:310` (component) opens with Name focused, an empty Date and Note, Calendar selected and Add disabled
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:317`: the New event form shows Cancel
    - `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:318`: and no back arrow
  - `tests/e2e/settings/new-date-forms.spec.ts:55` (e2e) [P1] should add an anniversary from the Dates list and show it on the list and on Home
    - `tests/e2e/settings/new-date-forms.spec.ts:74`: the New anniversary form shows Cancel in the bar in the real app

---

#### SHELL-07 (P2): The Settings back arrow goes one step back for a page opened inside the app, and up to the parent page for one opened by link or reload, so it never leaves the app. The first Settings page shows the arrow only in the bottom-dock form and only when opened inside the app.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** End-to-end tests cover the in-app, link and reload cases and the first page's arrow; the column-form absence is asserted in a component test, the only level that can drive the side column.
- **Stated behaviours:**
  - ✅ For a page opened inside the app the arrow goes one step back (history does not grow)
  - ✅ For a page opened by a link the arrow goes up to the parent page in the same entry and never leaves the app
  - ✅ For a reloaded page the arrow goes up one level
  - ✅ The first Settings page shows the arrow in the bottom-dock form when opened inside the app, and it returns to the opening screen
  - ✅ The first Settings page shows no arrow after a link or fresh load
  - ✅ The first Settings page shows no arrow in the column form
- **Tests:**
  - `tests/e2e/settings/settings-stack.spec.ts:43` (e2e) [P0] should push Photos as one history entry, save an offline choice and show it on the row after back
    - `tests/e2e/settings/settings-stack.spec.ts:55`: the first page has a Back arrow when the gear opened it
    - `tests/e2e/settings/settings-stack.spec.ts:97`: the arrow returns to /settings
    - `tests/e2e/settings/settings-stack.spec.ts:98`: history did not grow
  - `tests/e2e/settings/settings-stack.spec.ts:236` (e2e) [P0] should replace the entry with /settings, not leave the app, when a fresh load at Photos goes back
    - `tests/e2e/settings/settings-stack.spec.ts:250`: the arrow goes up to /settings
    - `tests/e2e/settings/settings-stack.spec.ts:252`: in the same history entry
    - `tests/e2e/settings/settings-stack.spec.ts:254`: and the first page then has no arrow
  - `tests/e2e/settings/settings-stack.spec.ts:170` (e2e) [P0] should stay on Photos across a reload and go back one level from there
    - `tests/e2e/settings/settings-stack.spec.ts:187`: after a reload the arrow still goes up to /settings
  - `tests/e2e/navigation/settings-navigation-rules.spec.ts:196` (e2e) [P1] should go up one level from pasted links without leaving the app
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:212`: a pasted date-page link goes up to the Dates list
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:214`: without adding history
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:220`: then up to the Settings top page
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:222`: still without adding history
  - `src/components/Settings/__tests__/SettingsStack.test.tsx:601` (component) is absent after a fresh load
    - `src/components/Settings/__tests__/SettingsStack.test.tsx:605`: no arrow on the first page after a fresh load
  - `src/components/Settings/__tests__/SettingsStack.test.tsx:608` (component) is absent in the column form (%s)
    - `src/components/Settings/__tests__/SettingsStack.test.tsx:613`: no arrow on the first page in the column form, opened inside the app

---

#### SHELL-08 (P2): A Settings address with no page, or one this device cannot use (Notifications outside the iPhone app; Photos where the device cannot tell mobile data), shows the first Settings page and corrects the address, and those rows are hidden. A reload on a one-field edit page or a New event / New anniversary form shows its parent page instead.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Every stated case is asserted end to end in a real browser: the unknown address, both unavailable pages with their hidden rows, and the reload of a one-field page and of both forms.
- **Stated behaviours:**
  - ✅ A Settings address with no page shows the first Settings page and corrects the address
  - ✅ Photos, where the device cannot tell mobile data: the address shows the first page, is corrected, and the row is hidden
  - ✅ Notifications outside the iPhone app: the row is hidden and its address shows the first page, corrected
  - ✅ A reload on a one-field edit page shows its parent page
  - ✅ A reload on the New event or New anniversary form shows its parent (the Dates list)
- **Tests:**
  - `tests/e2e/settings/settings-stack.spec.ts:274` (e2e) [P1] should show the top page, rewriting the URL, for a page that does not exist
    - `tests/e2e/settings/settings-stack.spec.ts:281`: the first Settings page shows
    - `tests/e2e/settings/settings-stack.spec.ts:282`: the address is corrected to /settings
  - `tests/e2e/settings/settings-stack.spec.ts:285` (e2e) [P1] should have no Photos row or page where the connection type is not reported
    - `tests/e2e/settings/settings-stack.spec.ts:294`: the first page shows for /settings/photos
    - `tests/e2e/settings/settings-stack.spec.ts:295`: the address is corrected
    - `tests/e2e/settings/settings-stack.spec.ts:296`: there is no Photos row
  - `tests/e2e/settings/push-switches-web.spec.ts:21` (e2e) [P1] should show no Notifications row or page in a browser
    - `tests/e2e/settings/push-switches-web.spec.ts:42`: no Notifications row in a browser
    - `tests/e2e/settings/push-switches-web.spec.ts:63`: /settings/notifications shows the first page
    - `tests/e2e/settings/push-switches-web.spec.ts:64`: the address is corrected
  - `tests/e2e/navigation/settings-navigation-rules.spec.ts:132` (e2e) [P1] should reload a one-field page and a form page to the page above them
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:148`: reloading Profile > Name lands on /settings/profile
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:150`: the Name page is gone
    - `tests/e2e/navigation/settings-navigation-rules.spec.ts:164`: reloading the New event form lands on /settings/dates
  - `tests/e2e/settings/new-date-forms.spec.ts:215` (e2e) [P1] should show the Dates list when the New ${kind} form is reloaded
    - `tests/e2e/settings/new-date-forms.spec.ts:228`: the Dates list shows after the reload
    - `tests/e2e/settings/new-date-forms.spec.ts:229`: at /settings/dates
    - `tests/e2e/settings/new-date-forms.spec.ts:230`: with no form page (run for event and anniversary)

---

#### SHELL-09 (P1): Tapping the bell opens a list with New and Old tabs, always on New, with "No new notifications" / "No earlier notifications" when empty. It has no address or back step, and closes on a tap outside (which presses nothing underneath), on a change of screen, or when the app goes to the background.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests assert every stated behaviour of the list, including both empty messages and each way it closes; the e2e bell specs open it, switch tabs and close it by an outside tap in a real browser (tests/e2e/notes/notification-bell.spec.ts:166, 173, 223). The view-change close is asserted at src/components/Navigation/__tests__/NotificationsBell.test.tsx:419.
- **Stated behaviours:**
  - ✅ Tapping the bell opens a list with New and Old tabs
  - ✅ The list always opens on New, also after it was closed on Old
  - ✅ New shows "No new notifications" when empty
  - ✅ Old shows "No earlier notifications" when empty
  - ✅ Opening and closing the list changes neither the address nor the history
  - ✅ A tap outside closes the list and is caught by a full-screen layer above the page, so nothing underneath is pressed
  - ✅ A change of screen closes the list
  - ✅ The list closes when the app goes to the background, not when it comes back
- **Tests:**
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:170` (component) opens on New with "No new notifications" when nothing is waiting
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:176`: the list is visible after a tap on the bell
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:177`: New is the selected tab
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:178`: "No new notifications" shows
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:210` (component) keeps "Update now" out of Old, and lists it before the unread lines in New
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:224`: Old shows "No earlier notifications" when it has no line
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:296` (component) opens on New again after the list was closed on Old
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:303`: New is selected again on reopening
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:390` (component) covers the screen above the header and below the list with a catcher whose tap closes the list
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:396`: a fixed full-screen layer sits above the header
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:401`: a tap on it closes the list
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:402`: and the layer goes with it
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:433` (component) opens and closes without touching the address or the history
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:446`: no history entry is pushed
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:447`: none is replaced
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:448`: the address is unchanged
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:449`: the history length is unchanged
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:422` (component) closes when the app goes to the background, not when it comes back
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:427`: still open on a return to the front
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:430`: closed on going to the background

---

#### SHELL-10 (P1): The bell shows a red dot while the "haven't answered" line shows, an update is ready (iPhone app only), or any line is unread. Unread lines are bold with their own dot; read lines are plain and sit in Old.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** All three reasons for the bell dot, the per-line dot and the move to Old are asserted in component and e2e tests. The bold-versus-plain text of ordinary lines is never asserted.
- **Stated behaviours:**
  - ✅ The bell shows its dot while the "haven't answered" line shows
  - ✅ The bell shows its dot while an update is ready, in the iPhone app only
  - ✅ The bell shows its dot while any line is unread and none once all are read
  - ✅ An unread line carries its own dot
  - ✅ A read line has no dot and sits in Old
  - ❌ Unread lines are drawn bold and read lines plain
- **Tests:**
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:138` (component) shows the dot only while an update is ready or a line is unread
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:143`: no dot while an update is only downloading
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:147`: the bell carries its dot when an update is ready (iPhone app)
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:164`: dot with an unread line
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:167`: no dot once the line is read
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:198` (component) never shows "Update now" on the website, whatever the update status says
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:203`: no dot for a ready update outside the iPhone app
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:262` (component) marks an unread line with a red dot, a 44px row and a heart tile, and a read one with none
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:269`: the unread line is marked unread
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:270`: and has its own red dot
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:276`: the read line in Old is marked read
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:277`: and has no dot
  - `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:191` (component) keeps the bell dot on with only the pinned line
    - `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:194`: dot with only the "haven't answered" line
  - `tests/e2e/notes/notification-bell.spec.ts:128` (e2e) [P0] 12.1-E2E-001 the partner sends a note and the line and both dots arrive live, and survive opening the list and a reload
    - `tests/e2e/notes/notification-bell.spec.ts:164`: the bell dot appears with an unread line in the real app
    - `tests/e2e/notes/notification-bell.spec.ts:169`: the line carries its own dot
  - `tests/e2e/notes/notification-bell.spec.ts:189` (e2e) [P0] 12.1-E2E-002 a tap on the line opens Love Notes, moves it to Old and clears both dots, and another session shows it read after a reload
    - `tests/e2e/notes/notification-bell.spec.ts:220`: the bell dot is gone once the line is read
    - `tests/e2e/notes/notification-bell.spec.ts:225`: the read line is in Old
    - `tests/e2e/notes/notification-bell.spec.ts:227`: with no dot
- **Gaps:**
  - Missing: Unread lines are drawn bold and read lines plain: no test asserts the weight of an ordinary line (font-semibold / font-normal at src/components/Navigation/NotificationsBell.tsx:344); only the pinned "haven't answered" line's bold text is asserted (NotificationsBell.pinned.test.tsx:176)
- **Recommendation:** (component) Given one unread and one read love-note line in the store, when the list opens on New and then Old, then the unread line's text has the bold class (font-semibold) and the read line's text has the plain class (font-normal).

---

#### SHELL-11 (P2): Lines name the partner (or "Your partner"; "Someone" for a request with no name). Unread love notes and photos are one counted line each ("sent you 3 love notes"); every other kind is one line per item, and "You both answered today's question" becomes "…Monday's question" once that date has passed on the device.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests assert every wording (partner name, "Your partner", "Someone", the counts, the weekday switch), pgTAP asserts the server's grouping, and e2e tests show counted lines and both wordings of the both-answered line in the real app.
- **Stated behaviours:**
  - ✅ A line names the partner
  - ✅ A line says "Your partner" when the partner has no name
  - ✅ A request with no name says "Someone"
  - ✅ Unread love notes are one counted line ("sent you 3 love notes")
  - ✅ Unread photos are one counted line
  - ✅ Every other kind is one line per item
  - ✅ "You both answered today's question" becomes "…Monday's question" once that date has passed on the device
- **Tests:**
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:249` (component) names the partner, counts the notes and has no exclamation mark
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:253`: "Jessie sent you a love note"
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:256`: "Jessie sent you 3 love notes" for a count of 3
  - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:139` (component) words %j as "%s"
    - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:154`: each row's wording: "added 4 photos", "Someone sent you a partner request", "Your partner accepted your partner request", one sentence per other kind
  - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:240` (component) lists every unread line of a single-item kind apart, and each read one in Old
    - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:253`: two nudges are two lines
    - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:255`: a read event is its own line in Old
  - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:310` (component) stops saying today's once that day has passed, in Old too, when the line %s
    - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:319`: reads "today's question" on the day
    - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:327`: the next morning the same line names its weekday
  - `supabase/tests/database/55_notification_kinds.sql:343` (api) NOTIF-KIND-025: the three photos are one line that counts them

  - `supabase/tests/database/55_notification_kinds.sql:348` (api) NOTIF-KIND-026: every nudge is its own line


---

#### SHELL-12 (P0): Only the current partner's lines show; partner requests show whoever sent them, and are the only lines an account with no partner sees. The server applies the same rule, and each person can read only their own notifications and cannot write them directly.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** pgTAP asserts an allowed and a denied case for the partner filter, for reading own rows and for direct writes, and the unlinked-caller rule; unit and component tests assert the same filter in the app, and an e2e test shows an unlinked account receiving a request line (tests/e2e/notes/notification-bell-kinds.spec.ts:428). Lowered from FULL by the independent check: No server test gives a linked account a partner request from someone who is not its partner; the server tests show requests only to accounts with no partner (supabase/tests/database/55_notification_kinds.sql:433).
- **Stated behaviours:**
  - ✅ The app shows only the current partner's lines once the partner is known
  - ✅ The app shows a partner request whoever sent it, linked or not
  - ✅ Partner requests are the only lines an account with no partner sees in the app
  - ✅ Server: the lines function returns the current partner's lines and hides another person's or pairing's items
  - ✅ Server: a caller with no partner gets only its partner-request lines (and none of any other kind)
  - ✅ Server: each person can read their own notifications (allowed) and none of another account's (denied)
  - ✅ Server: a person cannot write notifications directly
  - ❌ Server: a linked account also gets a partner request sent by someone who is not its partner
- **Tests:**
  - `supabase/tests/database/54_notification_history.sql:161` (api) NOTIF-014: three unread notes from the partner are one line, a stranger's item is hidden

  - `supabase/tests/database/54_notification_history.sql:155` (api) NOTIF-013: the owner reads their own items

  - `supabase/tests/database/54_notification_history.sql:249` (api) NOTIF-024: another account reads none of A's items and marks none

  - `supabase/tests/database/54_notification_history.sql:174` (api) NOTIF-016: the owner cannot write the table directly

  - `supabase/tests/database/55_notification_kinds.sql:433` (api) NOTIF-KIND-040: an unlinked caller sees its two partner-request lines

  - `tests/unit/stores/notificationsSlice.bell.test.ts:275` (unit) shows a partner request whoever sent it, linked or unlinked
    - `tests/unit/stores/notificationsSlice.bell.test.ts:276`: linked: the partner's line and the request show, an old partner's line does not
    - `tests/unit/stores/notificationsSlice.bell.test.ts:277`: unlinked: only the request shows
- **Gaps:**
  - Missing: No server test gives a linked account a partner request from someone who is not its partner; the server tests show requests only to accounts with no partner (supabase/tests/database/55_notification_kinds.sql:433).

---

#### SHELL-13 (P1): "You haven't answered today's question" is pinned at the top of New while a partner is linked and today's answer is missing (an answer waiting to send counts as answered), and from midnight on the device, offline included. Tapping it opens Daily and marks nothing; it stays until the person answers.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Four e2e tests on real data cover the pinned line, the tap, the queued offline answer, device midnight and the no-partner case; component tests add the offline midnight and the marks-nothing check.
- **Stated behaviours:**
  - ✅ "You haven't answered today's question" is pinned first in New while a partner is linked and today's answer is missing
  - ✅ An account with no partner has no pinned line
  - ✅ An answer waiting to send counts as answered: the line goes at once offline and stays gone once sent
  - ✅ The line appears from midnight on the device with no reload
  - ✅ The line appears at midnight with no connection too
  - ✅ Tapping it opens Daily and marks nothing
  - ✅ It stays (after opening, a tap and a reload) until the person answers, then goes
- **Tests:**
  - `tests/e2e/daily/daily-pinned-line.spec.ts:77` (e2e) [P0] 12.3-E2E-001 the line is first in New with its dot, survives opening, a tap on it and a reload, goes when the question is answered, and another session drops it after a reload
    - `tests/e2e/daily/daily-pinned-line.spec.ts:98`: the line shows with its text
    - `tests/e2e/daily/daily-pinned-line.spec.ts:100`: it is the first row of New
    - `tests/e2e/daily/daily-pinned-line.spec.ts:118`: a tap opens Daily
    - `tests/e2e/daily/daily-pinned-line.spec.ts:123`: the line is still there after the tap
    - `tests/e2e/daily/daily-pinned-line.spec.ts:131`: and after a reload
    - `tests/e2e/daily/daily-pinned-line.spec.ts:155`: the bell dot goes once the question is answered
    - `tests/e2e/daily/daily-pinned-line.spec.ts:158`: and the line with it
  - `tests/e2e/daily/daily-pinned-line.spec.ts:191` (e2e) [P0] 12.3-E2E-002 a pick queued offline takes the line and the dot away at once, and they stay gone once it is sent
    - `tests/e2e/daily/daily-pinned-line.spec.ts:220`: the dot goes with the pick only queued offline
    - `tests/e2e/daily/daily-pinned-line.spec.ts:222`: the line is gone
    - `tests/e2e/daily/daily-pinned-line.spec.ts:238`: still gone after the pick is sent
  - `tests/e2e/daily/daily-pinned-line.spec.ts:242` (e2e) [P1] 12.3-E2E-003 the line appears at the device midnight with no reload and no push
    - `tests/e2e/daily/daily-pinned-line.spec.ts:280`: no dot before midnight
    - `tests/e2e/daily/daily-pinned-line.spec.ts:291`: the dot appears once the device clock passes midnight
    - `tests/e2e/daily/daily-pinned-line.spec.ts:293`: with the pinned line
  - `tests/e2e/daily/daily-pinned-line.spec.ts:299` (e2e) [P1] 12.3-E2E-004 an account with no partner has no line
    - `tests/e2e/daily/daily-pinned-line.spec.ts:326`: no bell dot for an unlinked account
    - `tests/e2e/daily/daily-pinned-line.spec.ts:328`: no pinned line
  - `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:350` (component) shows the line at midnight with no connection: the read fails and the old day stays
    - `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:361`: the dot shows at midnight offline
    - `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:363`: exactly one pinned line
  - `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:197` (component) opens Daily on a tap, marks nothing and stays
    - `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:204`: the tap opens Daily
    - `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:205`: no kind is marked read
    - `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:206`: no single line is marked read
    - `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:209`: the line is still pinned

---

#### SHELL-14 (P1): Tapping a line closes the list and opens its place: love note → Love Notes, photo → Photos, partner request or acceptance → Partner, event, anniversary or date reminder → Home, nudge → Daily. Both-answered opens Daily, or Past questions at that day once the date has passed; a late answer opens Past questions at that day.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A component test asserts the destination chosen for every kind of line; e2e tests follow the tap into the real screen for love notes, both-answered (today and an earlier day) and late answers.
- **Stated behaviours:**
  - ✅ Tapping a line closes the list
  - ✅ A love-note line opens Love Notes
  - ✅ A photo line opens Photos
  - ✅ A partner request or acceptance line opens Partner
  - ✅ An event, anniversary or date-reminder line opens Home
  - ✅ A nudge line opens Daily
  - ✅ A both-answered line opens Daily while it is today's
  - ✅ A both-answered line opens Past questions at that day once the date has passed
  - ✅ A late-answer line opens Past questions at that day
- **Tests:**
  - `tests/e2e/notes/notification-bell.spec.ts:189` (e2e) [P0] 12.1-E2E-002 a tap on the line opens Love Notes, moves it to Old and clears both dots, and another session shows it read after a reload
    - `tests/e2e/notes/notification-bell.spec.ts:218`: the list closes on the tap
    - `tests/e2e/notes/notification-bell.spec.ts:219`: Love Notes is open
  - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:189` (component) a tap on a %s line reads its kind and opens %s
    - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:205`: the list closes
    - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:208`: photo opens Photos; partner request and acceptance open Partner; nudge and today's both-answered open Daily
  - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:214` (component) a tap on a %s line reads that one line and opens Home
    - `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:225`: event, anniversary and date-reminder lines open Home
  - `tests/e2e/daily/daily-late-answer.spec.ts:127` (e2e) [P0] 12.4-E2E-001 the partner answers an earlier day: its line arrives live, a tap opens Past questions at that day and reads both late lines
    - `tests/e2e/daily/daily-late-answer.spec.ts:221`: the list closes
    - `tests/e2e/daily/daily-late-answer.spec.ts:222`: Past questions opens
    - `tests/e2e/daily/daily-late-answer.spec.ts:225`: with that day's row on screen
  - `tests/e2e/daily/daily-late-answer.spec.ts:334` (e2e) [P1] 12.4-E2E-003 a both-answered line for an earlier day names its weekday, and a tap opens Past questions at that day
    - `tests/e2e/daily/daily-late-answer.spec.ts:377`: an earlier day's both-answered line opens Past questions
    - `tests/e2e/daily/daily-late-answer.spec.ts:380`: with that day's row on screen
  - `tests/e2e/daily/daily-late-answer.spec.ts:254` (e2e) [P1] 12.4-E2E-002 the partner answers the worker's current question: 'You both answered today's question' arrives and no late-answer line
    - `tests/e2e/daily/daily-late-answer.spec.ts:330`: the list closes
    - `tests/e2e/daily/daily-late-answer.spec.ts:331`: today's both-answered line opens Daily

---

#### SHELL-15 (P1): Lines become read by visiting their place by any route: Photos reads photo lines, Partner reads request and acceptance lines, Daily reads nudge and both-answered lines, Past questions also reads late-answer lines, Love Notes reads love-note lines. Date lines are read only by tapping that one line; opening the list or switching tabs reads nothing.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Hook tests assert which kinds each place reads and that no place reads a date line; e2e tests confirm on the server that a dock visit to Photos, Partner, Love Notes and Past questions reads its lines, that Home leaves an event line unread until it is tapped, and that opening the list reads nothing.
- **Stated behaviours:**
  - ✅ Opening Photos (from the dock, not only by a tap on the line) reads the photo lines and leaves other kinds unread
  - ✅ Opening Partner reads the request and acceptance lines
  - ✅ Opening Daily reads the nudge and both-answered lines
  - ✅ Partner's Past questions page also reads the late-answer lines; Partner's top page does not
  - ✅ Opening Love Notes by any route reads the love-note lines
  - ✅ A date line (event, anniversary, date reminder) is read only by a tap on that one line; a visit to Home leaves it unread
  - ✅ Opening the list or switching tabs reads nothing
- **Tests:**
  - `src/hooks/__tests__/useBellVisitReads.test.ts:60` (unit) on entering %s reads %j
    - `src/hooks/__tests__/useBellVisitReads.test.ts:69`: Photos reads photo; Partner reads partner_request and partner_accept; Daily reads daily_nudge and daily_both_answered
  - `src/hooks/__tests__/useBellVisitReads.test.ts:72` (unit) reads the late-answer kind with the partner kinds on Past questions
    - `src/hooks/__tests__/useBellVisitReads.test.ts:77`: Past questions also reads daily_late_answer
  - `src/hooks/__tests__/useBellVisitReads.test.ts:122` (unit) never reads a date kind, whichever view is current
    - `src/hooks/__tests__/useBellVisitReads.test.ts:128`: no view reads event lines
    - `src/hooks/__tests__/useBellVisitReads.test.ts:129`: nor anniversary lines
    - `src/hooks/__tests__/useBellVisitReads.test.ts:130`: nor date-reminder lines
  - `tests/e2e/notes/notification-bell.spec.ts:238` (e2e) [P0] 12.1-E2E-003 opening Love Notes from the dock reads every love-note line
    - `tests/e2e/notes/notification-bell.spec.ts:248`: the bell dot goes on opening Love Notes from the dock
    - `tests/e2e/notes/notification-bell.spec.ts:251`: the item is read on the server
  - `tests/e2e/notes/notification-bell-kinds.spec.ts:258` (e2e) [P0] 12.2-E2E-002 partner photos are one counted line, and opening Photos from the dock reads it while an unread love note stays
    - `tests/e2e/notes/notification-bell-kinds.spec.ts:309`: the photo items are read on the server after the Photos visit
    - `tests/e2e/notes/notification-bell-kinds.spec.ts:312`: the love note is not
    - `tests/e2e/notes/notification-bell-kinds.spec.ts:319`: the love-note line is still in New
  - `tests/e2e/notes/notification-bell-kinds.spec.ts:160` (e2e) [P0] 12.2-E2E-001 the partner adds an event: the line arrives live, wraps whole at 360px, opening Home leaves it unread and a tap moves it to Old
    - `tests/e2e/notes/notification-bell-kinds.spec.ts:238`: the event line is still unread after opening Home from the dock
    - `tests/e2e/notes/notification-bell-kinds.spec.ts:239`: and unread on the server
    - `tests/e2e/notes/notification-bell-kinds.spec.ts:249`: a tap on the line reads it on the server

---

#### SHELL-16 (P2): Read state is kept on the server, so a line read on one device is read on all, and only items that arrived up to the moment of the visit are marked. Old keeps the 50 most recently read lines; unread lines are never deleted.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** pgTAP asserts the visit-moment limit, the 50-line trim, the dropped oldest batch and the surviving unread item on the server; e2e tests show the same trim through the app and a second session seeing the read state.
- **Stated behaviours:**
  - ✅ Read state is kept on the server: a line read on one device shows read on another session of the account after it refreshes
  - ✅ Only items that arrived up to the moment of the visit are marked; later ones stay unread
  - ✅ Old keeps the 50 most recently read lines and drops the oldest
  - ✅ Unread lines are never deleted by the trim
- **Tests:**
  - `tests/e2e/notes/notification-bell.spec.ts:189` (e2e) [P0] 12.1-E2E-002 a tap on the line opens Love Notes, moves it to Old and clears both dots, and another session shows it read after a reload
    - `tests/e2e/notes/notification-bell.spec.ts:232`: a second session of the same account loses the dot after a reload
    - `tests/e2e/notes/notification-bell.spec.ts:235`: and shows the line in Old
  - `tests/e2e/notes/notification-bell.spec.ts:309` (e2e) [P1] 12.1-E2E-005 a 51st read line drops the oldest and an unread line survives
    - `tests/e2e/notes/notification-bell.spec.ts:352`: 50 read batches remain after the 51st
    - `tests/e2e/notes/notification-bell.spec.ts:353`: the oldest is the one dropped
    - `tests/e2e/notes/notification-bell.spec.ts:354`: the unread item is still there
    - `tests/e2e/notes/notification-bell.spec.ts:360`: Old shows 50 lines
  - `supabase/tests/database/54_notification_history.sql:182` (api) NOTIF-017: p_seen_at limits what is marked

  - `supabase/tests/database/54_notification_history.sql:338` (api) NOTIF-039: a visit 10 s old reads the photo from 30 s ago and not the one from 2 s ago

  - `supabase/tests/database/54_notification_history.sql:297` (api) NOTIF-027: the partner's read items are trimmed to the 50 newest batches

  - `supabase/tests/database/54_notification_history.sql:310` (api) NOTIF-029: the unread item (newer than now) survives the trim


---

#### SHELL-17 (P2): A visit made offline, or whose request failed, is kept on the phone with its time and sent on the next refresh, so lines that arrived after it stay unread. Offline the covered lines show read at once; a kept visit made with a previous partner (or while unlinked) never reads a new partner's lines.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The kept visit, its later send, the partner tag and the server's refusal for another partner are asserted in store unit tests, pgTAP (NOTIF-042, NOTIF-043) and one e2e test. That the screen itself shows the lines read while still offline is proven only as store state.
- **Stated behaviours:**
  - ✅ A visit made offline is kept on the phone with its time, and nothing is sent
  - ✅ A visit whose request failed is kept on the phone
  - ✅ A kept visit is sent first, with its own time, on the next refresh, then forgotten
  - ✅ Lines that arrived after the visit stay unread
  - ✅ A kept visit made with a previous partner never reads a new partner's lines
  - ✅ A kept visit made while unlinked never reads a new partner's lines
  - ❌ Offline, the bell on screen shows the covered lines read at once
- **Tests:**
  - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:234` (unit) keeps the moment it happened, sends nothing, shows the kind read and leaves the copy as it was
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:242`: nothing is sent offline
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:244`: the kept visit is tagged with the partner
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:245`: and carries the time it happened
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:247`: the store marks the covered line read at once (store state only, not the screen)
  - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:171` (unit) leaves the line unread, logs, and keeps the visit when the call fails
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:177`: the line stays unread
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:182`: the visit is kept
  - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:294` (unit) is sent first, with its own time, on the next read, then forgotten
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:311`: the kept visit is sent with its own time before the lines are read
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:313`: then forgotten
  - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:388` (unit) is sent with the partner it was made with after a re-link, and forgotten when the server reads nothing
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:402`: the kept visit is sent tagged with the previous partner
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:405`: and forgotten
  - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:409` (unit) a visit made while unlinked is dropped unsent once the account is linked
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:419`: nothing is marked
    - `tests/unit/stores/notificationsSlice.bell.reads.test.ts:420`: the kept visit is dropped
  - `tests/e2e/notes/notification-bell.spec.ts:260` (e2e) [P1] 12.1-E2E-004 a visit made offline counts when it happened: the note before it is read, the one after stays unread
    - `tests/e2e/notes/notification-bell.spec.ts:279`: the offline visit is kept on the device
    - `tests/e2e/notes/notification-bell.spec.ts:295`: the note before the visit is read on the server after reconnecting
    - `tests/e2e/notes/notification-bell.spec.ts:296`: the note after it is not
    - `tests/e2e/notes/notification-bell.spec.ts:306`: the kept visit is cleared
- **Gaps:**
  - Missing: Offline, the bell on screen shows the covered lines read at once: only the store's state is asserted (tests/unit/stores/notificationsSlice.bell.reads.test.ts:247, 271); no component or e2e test looks at the bell's dot or list while the device is still offline (the e2e test at tests/e2e/notes/notification-bell.spec.ts:260 checks the bell only after the connection returns)
- **Recommendation:** (e2e) Given one unread partner love note shown on Home and Love Notes already loaded, when the device goes offline and the person opens Love Notes and returns to Home, then while still offline the bell has no dot, New shows "No new notifications" and the line is in Old with no dot.

---

#### SHELL-18 (P1): The bell shows the lines saved on the phone first (offline too), then refreshes on start, on reconnect, on return to the front, on a live signal from the partner, on a push arriving while open, and every 30 seconds while visible. A failed refresh keeps what is shown; sign-out clears the lines and their saved copy.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Every refresh trigger and the sign-out clearing are asserted (hook and App tests for the triggers, e2e for start, the live signal, the 30-second re-read and sign-out). The two screen states the requirement names, saved lines offline and a failed refresh, are proven only as store state; the 30-second test advances the app's own BELL_REREAD_INTERVAL_MS constant (30 000 ms).
- **Stated behaviours:**
  - ✅ The lines refresh on start
  - ✅ The lines refresh on reconnect
  - ✅ The lines refresh on every return to the front
  - ✅ The lines refresh on a live signal from the partner
  - ✅ The lines refresh on a push arriving while the app is open
  - ✅ The lines refresh every 30 seconds while visible and not while hidden
  - ✅ Sign-out clears the lines and their saved copy
  - ❌ The bell on screen shows the lines saved on the phone first, offline too
  - ❌ After a failed refresh the bell on screen keeps what is shown
- **Tests:**
  - `src/hooks/__tests__/useBellListener.test.ts:192` (unit) re-reads every time the app comes back to the front, however soon
    - `src/hooks/__tests__/useBellListener.test.ts:198`: a return to the front re-reads the lines
    - `src/hooks/__tests__/useBellListener.test.ts:202`: again a second later
  - `src/hooks/__tests__/useBellListener.test.ts:212` (unit) re-reads on a push that arrives in front, linked or not, and not when signed out
    - `src/hooks/__tests__/useBellListener.test.ts:219`: a push arriving while open re-reads the lines
  - `src/hooks/__tests__/useBellListener.test.ts:231` (unit) re-reads every 30 seconds while the page is visible, linked or not, and not while hidden
    - `src/hooks/__tests__/useBellListener.test.ts:239`: one re-read after the interval
    - `src/hooks/__tests__/useBellListener.test.ts:243`: none while hidden
    - `src/hooks/__tests__/useBellListener.test.ts:247`: again once visible
  - `tests/unit/App.localCopyRefresh.test.tsx:246` (component) on the window online event while signed in
    - `tests/unit/App.localCopyRefresh.test.tsx:252`: reconnecting runs the saved-copy refreshers (the bell's is one, bell.test.ts:183)
  - `tests/e2e/notes/notification-bell.spec.ts:128` (e2e) [P0] 12.1-E2E-001 the partner sends a note and the line and both dots arrive live, and survive opening the list and a reload
    - `tests/e2e/notes/notification-bell.spec.ts:164`: the dot arrives live after the partner's note, with no reload
    - `tests/e2e/notes/notification-bell.spec.ts:167`: with its line
    - `tests/e2e/notes/notification-bell.spec.ts:183`: the dot is there again after a reload (start)
    - `tests/e2e/notes/notification-bell.spec.ts:185`: with the line
  - `tests/e2e/notes/notification-bell.spec.ts:363` (e2e) [P1] 12.1-E2E-006 signing out leaves no line and no kept visit on the device
    - `tests/e2e/notes/notification-bell.spec.ts:386`: the saved lines copy is gone after sign-out
    - `tests/e2e/notes/notification-bell.spec.ts:392`: the store holds no lines
- **Gaps:**
  - Missing: The bell on screen shows the lines saved on the phone first, offline too: only the store is asserted (tests/unit/stores/notificationsSlice.bell.test.ts:120, 122: the saved copy is loaded offline with no server call); no component or e2e test opens the app offline, or before the server answers, and looks at the bell
  - Missing: After a failed refresh the bell on screen keeps what is shown: only the store is asserted (tests/unit/stores/notificationsSlice.bell.test.ts:151, 152); no component or e2e test fails the read and looks at the bell
- **Recommendation:** (e2e) Given a signed-in page whose bell shows one unread line (saved copy written), when the page is reloaded with get_notification_lines aborted and the device then offline, then the bell still shows its dot and the same line from the first frame after start-up; and given the read answers 500 while a line is shown, then the line and dot stay.

---

#### SHELL-19 (P1): The server adds a line when a love note is sent, a photo is added, a partner request is sent or accepted, an event or anniversary is added, a nudge is delivered, or the second answer arrives (plus a late-answer line when that question's date has passed for the receiver). Moods, pokes/kisses and the 8 PM reminder add none, and lines appear whatever the push switches say.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Database tests insert each source row and check the line it adds, including the late-answer case in both directions. Nothing checks the two "does not" statements: that moods, pokes/kisses and the evening reminder add no line, and that a line is added with the push switch off.
- **Stated behaviours:**
  - ✅ A love note sent adds a line for the receiver (none for the sender)
  - ✅ A photo added adds a line for the partner
  - ✅ A partner request sent adds a line for the person asked
  - ✅ An accepted request adds a line for the asker (a decline adds none)
  - ✅ An event or anniversary added adds a line for the partner
  - ✅ A nudge adds a line when it is delivered (at insert when not held, at release when held)
  - ✅ The second answer adds a line for the first picker; a first answer adds none
  - ✅ A late-answer line is added when that question's date has passed for the receiver, and not on the receiver's current date
  - ❌ Moods, pokes/kisses and the 8 PM reminder add no line
  - ❌ Lines are added whatever the push switches say
- **Tests:**
  - `supabase/tests/database/54_notification_history.sql:128` (api) NOTIF-011: each note adds one unread item for its recipient
    - `supabase/tests/database/54_notification_history.sql:134`: the sender gets no item
  - `supabase/tests/database/55_notification_kinds.sql:136` (api) NOTIF-KIND-006: each photo adds one item for the owner's partner, from the owner
    - `supabase/tests/database/55_notification_kinds.sql:141`: the owner gets none and an unlinked account adds none
  - `supabase/tests/database/55_notification_kinds.sql:156` (api) NOTIF-KIND-008: a pending request adds an item for the asked person, from the asker
    - `supabase/tests/database/55_notification_kinds.sql:174`: pending to declined adds no acceptance item
    - `supabase/tests/database/55_notification_kinds.sql:185`: pending to accepted adds an item for the asker
  - `supabase/tests/database/55_notification_kinds.sql:213` (api) NOTIF-KIND-015: an event and an anniversary add the partner's item with the title as detail
    - `supabase/tests/database/55_notification_kinds.sql:218`: the owner gets none; an unlinked account adds none
  - `supabase/tests/database/55_notification_kinds.sql:255` (api) NOTIF-KIND-017: a nudge that is not held adds an item at insert, and a held one adds none
    - `supabase/tests/database/55_notification_kinds.sql:262`: releasing the held nudge adds its item
    - `supabase/tests/database/55_notification_kinds.sql:278`: a first pick adds no item
    - `supabase/tests/database/55_notification_kinds.sql:286`: a second pick adds the first picker an item
  - `supabase/tests/database/56_late_answer_notification.sql:141` (api) NOTIF-LATE-004: the first picker gets the item, from the second picker, with the question's date as detail
    - `supabase/tests/database/56_late_answer_notification.sql:133`: a first pick adds no late-answer item
    - `supabase/tests/database/56_late_answer_notification.sql:215`: the receiver's current date adds no late-answer item
    - `supabase/tests/database/56_late_answer_notification.sql:240`: the same date counts as passed for a receiver whose zone is a day ahead
- **Gaps:**
  - Missing: No test inserts a mood, a poke, a kiss or an 8 PM reminder and checks that no line is added (55_notification_kinds.sql:80 only lists the notification triggers by name).
  - Missing: No test turns a receiver's push switch off and checks the line is still added.
- **Recommendation:** (api) Given a linked pair whose receiver has every push_preferences switch off, when the partner sends a love note and adds a photo, then one notifications row is added for each; and when the partner logs a mood, sends a poke and a kiss and an evening_self daily_reminders row is inserted, then the receiver's notifications count does not change.

---

#### SHELL-20 (P1): Date-reminder lines ("Tomorrow: …", "Today: …", "In a week: …", "In a month: …") are written by a server job that runs every 5 minutes, at 9:00 in the person's own time zone, for linked couples only. Each is written once per person, text and day, even after a time-zone change.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** The database tests run the writer at fixed instants and check the texts, the 9:00 local moment, the 5-minute job, the linked-only rule and the once-only rule across a zone change; clients cannot call the writer (57_date_reminder_lines.sql:113).
- **Stated behaviours:**
  - ✅ The lines read "Tomorrow: ...", "Today: ...", "In a week: ..." and "In a month: ..."
  - ✅ A server job runs the writer every 5 minutes
  - ✅ Lines are written at 9:00 in the person's own time zone, and not before
  - ✅ Only linked couples get lines (an unlinked or one-way-linked account gets none)
  - ✅ Each line is written once per person, text and day on repeated runs
  - ✅ A time-zone change between runs writes no second copy
- **Tests:**
  - `supabase/tests/database/57_date_reminder_lines.sql:128` (api) DATE-LINES-004: the date-reminder-lines job runs the writer every 5 minutes

  - `supabase/tests/database/57_date_reminder_lines.sql:216` (api) DATE-LINES-010: before 9:00 local only yesterday's reminders are written, caught up, and not the day before
    - `supabase/tests/database/57_date_reminder_lines.sql:221`: the partner in UTC, past 9:00, has Tomorrow and In a week lines at 09:00 UTC
    - `supabase/tests/database/57_date_reminder_lines.sql:235`: at 9:00 New York today's lines are written, including a Today line
  - `supabase/tests/database/57_date_reminder_lines.sql:143` (api) DATE-LINES-006: the month before 31 March is clamped to 28 February
    - `supabase/tests/database/57_date_reminder_lines.sql:304`: on the day the line reads "Today: ..."
  - `supabase/tests/database/57_date_reminder_lines.sql:278` (api) DATE-LINES-020: running again adds nothing: one line per reminder per person

  - `supabase/tests/database/57_date_reminder_lines.sql:284` (api) DATE-LINES-021: an unlinked account and one linked one way get no line

  - `supabase/tests/database/58_date_reminder_lines_once.sql:118` (api) DATE-ONCE-005: after the move, 9:00 in Los Angeles writes no second copy
    - `supabase/tests/database/58_date_reminder_lines_once.sql:107`: the reminder is written once at 9:00 New York
    - `supabase/tests/database/58_date_reminder_lines_once.sql:124`: nor does the next day's catch-up

---

#### SHELL-21 (P1): A push goes to the receiver of a love note (text, or "Sent you a picture"), to the partner when a photo, event or anniversary is added (edits never push), to the person asked when a partner request is sent, and to the asker when it is accepted (a decline sends nothing). The title is the sender's name ("Your partner" or "Someone" when there is none).

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** API tests write each source row through the real triggers and sender and read the recorded pushes: who they go to, their title and body, and that edits and declines record none. The no-name titles are checked on the payload builders.
- **Stated behaviours:**
  - ✅ A text love note pushes its text to the receiver's devices, none to the sender's
  - ✅ A picture-only love note pushes "Sent you a picture"
  - ✅ An added photo pushes to the partner
  - ✅ An added event or anniversary pushes to the partner; edits push nothing
  - ✅ A partner request pushes to the person asked
  - ✅ An acceptance pushes to the asker; a decline pushes nothing
  - ✅ The title is the sender's name
  - ✅ With no name the title is "Your partner", or "Someone" for a partner request
- **Tests:**
  - `tests/api/push-love-note-trigger.spec.ts:54` (api) [P0] a text note records one request per recipient device, none for the sender
    - `tests/api/push-love-note-trigger.spec.ts:90`: one request per receiver device
    - `tests/api/push-love-note-trigger.spec.ts:96`: none for the sender's device
    - `tests/api/push-love-note-trigger.spec.ts:98`: payload titled with the sender's name and carrying the note's text
  - `tests/api/push-love-note-trigger.spec.ts:110` (api) [P0] a picture-only note says a picture was sent
    - `tests/api/push-love-note-trigger.spec.ts:142`: body is "Sent you a picture"
  - `tests/api/push-partner-activity-trigger.spec.ts:136` (api) [P0] a photo records "Added a photo" for the partner, and a retry ignored on storage_path adds none
    - `tests/api/push-partner-activity-trigger.spec.ts:172`: the request is for the partner's device
    - `tests/api/push-partner-activity-trigger.spec.ts:173`: payload titled with the sender, body Added a photo
  - `tests/api/push-partner-activity-trigger.spec.ts:256` (api) [P0] an added event and anniversary record for the partner; their edits, the wedding date, the start date and a birthday record none
    - `tests/api/push-partner-activity-trigger.spec.ts:357`: the added event and anniversary each record their push
    - `tests/api/push-partner-activity-trigger.spec.ts:387`: only six requests exist on the partner's devices
    - `tests/api/push-partner-activity-trigger.spec.ts:389`: they belong to the event, the anniversary and the control mood, so no edit pushed
  - `tests/api/push-partner-activity-trigger.spec.ts:431` (api) [P0] a request records on the asked person's devices only, and its acceptance on the asker's only; a decline and the auto-declined requests record none
    - `tests/api/push-partner-activity-trigger.spec.ts:447`: the request goes to the asked person's devices
    - `tests/api/push-partner-activity-trigger.spec.ts:454`: titled with the asker's name
    - `tests/api/push-partner-activity-trigger.spec.ts:482`: the acceptance goes to the asker's device
    - `tests/api/push-partner-activity-trigger.spec.ts:508`: an auto-declined request records no acceptance push
    - `tests/api/push-partner-activity-trigger.spec.ts:509`: a declined request records none
  - `supabase/functions/send-push/payload.test.ts:149` (unit) a partner request says it was sent, titled with the asker or Someone
    - `supabase/functions/send-push/payload.test.ts:157`: no name falls back to the requester fallback
    - `supabase/functions/send-push/payload.test.ts:158`: a blank name is titled "Someone"

---

#### SHELL-22 (P1): No push is sent when the receiver switched that kind off (request and acceptance share one switch; events and anniversaries share "Dates"), when there is no partner, or to oneself; an account that never touched its switches has all on. Each event sends at most one push per device.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** The sender function is tested for every kind with its switch off, with no row, with no partner, to oneself and on a repeated call, and an API test proves the switch and the one-push-per-device rule against the real database (push-love-note-trigger.spec.ts:198).
- **Stated behaviours:**
  - ✅ No push is sent for a kind the receiver switched off
  - ✅ Request and acceptance share one switch; events and anniversaries share Dates
  - ✅ No push when there is no partner
  - ✅ No push to oneself
  - ✅ An account that never touched its switches has every kind on
  - ✅ Each event sends at most one push per device
- **Tests:**
  - `supabase/functions/send-push/handler.test.ts:892` (unit) every kind answers to one switch; both partner kinds share one, as do both date kinds, and each of the three daily kinds has its own
    - `supabase/functions/send-push/handler.test.ts:893`: partner_request and partner_accept map to partner_requests; event and anniversary map to dates
  - `supabase/functions/send-push/handler.test.ts:915` (unit) a kind with its switch off answers zeros, claims nothing and lists no device
    - `supabase/functions/send-push/handler.test.ts:925`: every kind with its switch off answers all zeros
    - `supabase/functions/send-push/handler.test.ts:926`: and claims no device
  - `supabase/functions/send-push/handler.test.ts:962` (unit) with no preferences row every kind is on
    - `supabase/functions/send-push/handler.test.ts:968`: every kind records on both devices with no preferences row
  - `supabase/functions/send-push/handler.test.ts:493` (unit) an unlinked owner of a mood or photo answers zero counts and claims nothing
    - `supabase/functions/send-push/handler.test.ts:504`: no partner answers zeros
    - `supabase/functions/send-push/handler.test.ts:505`: nothing claimed
  - `supabase/functions/send-push/handler.test.ts:509` (unit) a recipient equal to the sender claims nothing
    - `supabase/functions/send-push/handler.test.ts:515`: a push addressed to its own sender answers zeros
    - `supabase/functions/send-push/handler.test.ts:516`: nothing claimed
  - `tests/api/push-love-note-trigger.spec.ts:316` (api) [P0] a switch off stops the push on every device, and on restores it; no one else can touch the row
    - `tests/api/push-love-note-trigger.spec.ts:381`: with love notes off the note records no request on either device
    - `tests/api/push-love-note-trigger.spec.ts:386`: a direct post to the sender records none either
    - `tests/api/push-love-note-trigger.spec.ts:404`: switched back on, both devices record again

---

#### SHELL-23 (P0): A device not renewed for 30 days, or one Apple reports gone, is dropped from the account's devices. The sender accepts only requests carrying the server's shared secret, and a push problem never blocks the note, photo or answer from being saved.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The 30-day and Apple-gone drops and the secret check are tested on the sender function, and the note and photo inserts are tested with a failing push call. The same proof is missing for a daily answer; the secret check also has no test over the wire, only on the function with a fake database.
- **Stated behaviours:**
  - ✅ A device not renewed for 30 days is dropped and not sent to; one just inside 30 days is kept
  - ✅ A device Apple reports gone (410) is dropped
  - ✅ The sender refuses a request without the server's shared secret and accepts one with it
  - ✅ A push problem never blocks a love note from being saved
  - ✅ A push problem never blocks a photo from being saved
  - ❌ A push problem never blocks a daily answer from being saved
- **Tests:**
  - `supabase/functions/send-push/handler.test.ts:341` (unit) a stale registration is neither claimed nor sent, is deleted at now minus 30 days and counts gone
    - `supabase/functions/send-push/handler.test.ts:364`: the stale device counts gone
    - `supabase/functions/send-push/handler.test.ts:365`: only the fresh device is sent to
    - `supabase/functions/send-push/handler.test.ts:367`: the stale one is deleted with a 30-day cutoff
  - `supabase/functions/send-push/handler.test.ts:390` (unit) a registration just inside 30 days is still sent to
    - `supabase/functions/send-push/handler.test.ts:404`: a device one second inside 30 days still records
    - `supabase/functions/send-push/handler.test.ts:405`: and is not deleted
  - `supabase/functions/send-push/handler.test.ts:244` (unit) a 410 deletes that registration, sends the others and counts it gone
    - `supabase/functions/send-push/handler.test.ts:262`: a 410 counts the device gone and still sends to the other
    - `supabase/functions/send-push/handler.test.ts:264`: the gone registration is deleted
  - `supabase/functions/send-push/handler.test.ts:143` (unit) a missing, wrong or unset secret is refused before anything is read
    - `supabase/functions/send-push/handler.test.ts:153`: a missing, wrong or unset secret answers 401
  - `supabase/tests/database/35_push_devices.sql:357` (api) PUSH-DB-030: the insert succeeds when the pg_net call itself raises
    - `supabase/tests/database/35_push_devices.sql:365`: and the note is committed
    - `supabase/tests/database/35_push_devices.sql:483`: a mood, a photo and an interaction insert when the push call raises
    - `supabase/tests/database/35_push_devices.sql:495`: and all three rows are committed
  - `tests/api/push-love-note-trigger.spec.ts:262` (api) [P0] a sender that is down leaves the insert fast and committed
    - `tests/api/push-love-note-trigger.spec.ts:300`: the note insert returns no error with the sender unreachable
    - `tests/api/push-love-note-trigger.spec.ts:301`: in under 1.5 s
    - `tests/api/push-love-note-trigger.spec.ts:309`: and the note is stored
- **Gaps:**
  - Missing: No test records a daily answer (pick) while the push call raises or the sender is down and checks the answer is still saved.
- **Considered and rejected:**
  - `supabase/tests/database/49_daily_pick_pushes.sql:150` DAILY-PICK-011: with no settings row both picks land: With no settings row the trigger makes no push call at all, so this does not show an answer surviving a push call that fails.
- **Recommendation:** (api) Given push_sender_settings.sender_url set to '' so the push call raises, when the second partner's pick is recorded with record_daily_pick, then the call does not raise and both daily_picks rows are committed.

---

#### SHELL-24 (P1): In the iPhone app only, the first signed-in start asks for notification permission once; if declined, nothing is registered. Otherwise the device registers on every signed-in start and renews at most every 12 hours on return to the front; a device registering under another account moves to it, and a registration from an ended session is refused.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The app's permission, registration and 12-hour renewal logic is tested against stubbed iOS plugins, App's start-up wiring is tested by rendering App, and the move-to-another-account and ended-session rules are tested in the database. The real iOS prompt is never driven, which no CI test can do. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ Nothing happens outside the iPhone app (a browser, or a shell without the push plugins)
  - ❌ The first signed-in start asks for notification permission, and never again once answered
  - ❌ If declined, nothing is registered
  - ✅ Otherwise the device registers on every signed-in start
  - ✅ It renews at most every 12 hours on a return to the front
  - ✅ A device registering under another account moves to it
  - ✅ A registration from an ended session is refused, one from a live session accepted
- **Tests:**
  - `src/services/__tests__/pushNotifications.test.ts:94` (unit) asks permission when iOS has not asked, then registers
    - `src/services/__tests__/pushNotifications.test.ts:97`: registration starts
    - `src/services/__tests__/pushNotifications.test.ts:98`: permission is asked once
    - `src/services/__tests__/pushNotifications.test.ts:99`: the device registers
  - `src/services/__tests__/pushNotifications.test.ts:111` (unit) leaves a person who declined alone
    - `src/services/__tests__/pushNotifications.test.ts:115`: the result is denied
    - `src/services/__tests__/pushNotifications.test.ts:116`: permission is not asked again
    - `src/services/__tests__/pushNotifications.test.ts:117`: nothing is registered
  - `src/services/__tests__/pushNotifications.test.ts:243` (unit) renews at most once every 12 hours
    - `src/services/__tests__/pushNotifications.test.ts:251`: no renewal at 11 hours
    - `src/services/__tests__/pushNotifications.test.ts:255`: one renewal at 12 hours
    - `src/services/__tests__/pushNotifications.test.ts:259`: none an hour later
  - `tests/unit/App.pushRegistration.test.tsx:216` (component) once on signed-in start
    - `tests/unit/App.pushRegistration.test.tsx:220`: App starts push registration once when signed in
  - `supabase/tests/database/35_push_devices.sql:226` (api) PUSH-DB-023: token-one is owned by the second account only
    - `supabase/tests/database/35_push_devices.sql:220`: the second account now sees the token
    - `supabase/tests/database/35_push_devices.sql:233`: the first account keeps only its other token
  - `supabase/tests/database/35_push_devices.sql:899` (api) PUSH-DB-116: claims whose session was deleted by a global sign-out are refused
    - `supabase/tests/database/35_push_devices.sql:888`: a caller with a live session registers
    - `supabase/tests/database/35_push_devices.sql:912`: the refused calls created no row
- **Gaps:**
  - Missing: The first signed-in start asks for notification permission, and never again once answered: Every cited check counts calls on a stand-in for the push plugin; nothing runs the real iPhone app and checks the permission alert is asked on the first signed-in start and not again (the simulator script check-pushed-streak.zsh only checks that a token ends up registered).
  - Missing: If declined, nothing is registered: Only checked against a stand-in plugin told to answer "denied"; no run of the real iPhone app declines the alert and checks that no device row appears (the driver has "sim signin --decline-push", but no script uses it).

---

#### SHELL-25 (P0): Log out removes this device's registration (online only, waiting at most 3 seconds), unregisters it from Apple, and clears the app's delivered notifications and icon badge, offline too. "Log out of all devices" removes every device's registration; switching accounts without logging out clears delivered notifications and the badge.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Unit tests cover the online-only removal, the 3-second limit, the Apple unregister with the badge and delivered notifications cleared, and the account switch; the two server functions are tested in the database and API suites, and a browser test waits for the log-out-everywhere call (logout.spec.ts:166). Lowered from FULL by the independent check: Every cited test replaces the native plugins with mocks, so nothing runs the unregister, the removal of delivered notifications or the badge clear (ios/App/App/AppBadge.swift) on the iPhone shell. No test runs the native half of log out with the device offline.
- **Stated behaviours:**
  - ✅ Log out removes this device's registration before ending the session, when online
  - ✅ Offline, no removal request is sent and the session still ends
  - ✅ The removal waits at most 3 seconds
  - ❌ Log out unregisters from Apple and clears the app's delivered notifications and icon badge, with no network request
  - ✅ "Log out of all devices" removes every device's registration
  - ❌ Switching accounts without logging out clears delivered notifications and the badge, without unregistering
  - ❌ The native half of log out also runs with the device offline
- **Tests:**
  - `src/api/auth/__tests__/authServices.test.ts:439` (unit) online: drops this device's registration before ending the session
    - `src/api/auth/__tests__/authServices.test.ts:442`: unregister_push_device is called with this device's token
    - `src/api/auth/__tests__/authServices.test.ts:446`: before the session is ended
  - `src/api/auth/__tests__/authServices.test.ts:451` (unit) offline: sends no request and still ends the session
    - `src/api/auth/__tests__/authServices.test.ts:456`: no request offline
    - `src/api/auth/__tests__/authServices.test.ts:457`: the session still ends
  - `src/services/__tests__/pushNotifications.remove.test.ts:113` (unit) gives up after about 3 s so sign-out never hangs
    - `src/services/__tests__/pushNotifications.remove.test.ts:124`: still waiting at 2.9 s
    - `src/services/__tests__/pushNotifications.remove.test.ts:128`: settled by 3.1 s
  - `src/services/__tests__/pushNotifications.remove.test.ts:248` (unit) unregisters from APNs, empties Notification Center, clears the badge and forgets the token
    - `src/services/__tests__/pushNotifications.remove.test.ts:253`: unregisters from Apple
    - `src/services/__tests__/pushNotifications.remove.test.ts:255`: removes delivered notifications
    - `src/services/__tests__/pushNotifications.remove.test.ts:256`: clears the badge
    - `src/services/__tests__/pushNotifications.remove.test.ts:259`: makes no network request, so it runs offline too
  - `supabase/tests/database/39_unregister_all_push_devices.sql:71` (api) PUSH-ALL-003: both of their rows are gone
    - `supabase/tests/database/39_unregister_all_push_devices.sql:76`: another account's row is untouched
    - `supabase/tests/database/39_unregister_all_push_devices.sql:91`: a caller with no identity is refused
  - `tests/unit/stores/signOutStopsDevicePushes.test.ts:141` (unit) an in-place account switch empties Notification Center once
    - `tests/unit/stores/signOutStopsDevicePushes.test.ts:148`: an account switch clears delivered notifications once
    - `tests/unit/stores/signOutStopsDevicePushes.test.ts:149`: and does not unregister the device
- **Gaps:**
  - Missing: Every cited test replaces the native plugins with mocks, so nothing runs the unregister, the removal of delivered notifications or the badge clear (ios/App/App/AppBadge.swift) on the iPhone shell.
  - Missing: No test runs the native half of log out with the device offline.

---

#### SHELL-26 (P1): Tapping a push opens its place: love note → Love Notes, photo → Photos, partner request or acceptance (and poke/kiss) → Partner, event or anniversary → Home, the daily kinds (and mood) → Daily; a tapped date reminder opens Home. An unrecognised push opens nothing, a tap that launched the app is held until it is ready, and a tap dismisses the welcome screen.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The kind-to-view table, the held tap and the unknown push are unit-tested on the real routing code, and rendering App shows a reported tap changing the view and URL and closing the welcome screen. The tap itself comes from iOS, which is stubbed. Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ✅ Each push kind maps to its place: love note to Love Notes, photo to Photos, request/acceptance/poke/kiss to Partner, event/anniversary to Home, daily kinds and mood to Daily
  - ❌ A tapped push opens that view and its URL
  - ❌ A tapped date reminder opens Home
  - ✅ An unrecognised push opens nothing
  - ❌ A tap that arrives before the app is listening is held and delivered once
  - ❌ A tap dismisses the welcome screen
- **Tests:**
  - `src/services/__tests__/pushNotifications.delivered.test.ts:394` (unit) maps every kind to its view
    - `src/services/__tests__/pushNotifications.delivered.test.ts:412`: each of the 13 kinds returns its view
  - `src/services/__tests__/pushNotifications.delivered.test.ts:514` (unit) navigates nowhere for a tap it cannot route, and never throws
    - `src/services/__tests__/pushNotifications.delivered.test.ts:527`: no handler is called for an unknown or empty push
  - `src/services/__tests__/pushNotifications.delivered.test.ts:530` (unit) keeps a tap that arrives before anyone subscribes, and delivers it once
    - `src/services/__tests__/pushNotifications.delivered.test.ts:538`: the held tap reaches the first subscriber
    - `src/services/__tests__/pushNotifications.delivered.test.ts:543`: and no later one
  - `tests/unit/App.pushRegistration.test.tsx:262` (component) sets currentView, and the URL with it, when a tap is reported
    - `tests/unit/App.pushRegistration.test.tsx:269`: the view changes to the tapped one
    - `tests/unit/App.pushRegistration.test.tsx:270`: the URL follows
  - `tests/unit/App.pushRegistration.test.tsx:273` (component) dismisses the welcome splash a cold start would show, without stamping it as seen
    - `tests/unit/App.pushRegistration.test.tsx:284`: the welcome screen is gone
    - `tests/unit/App.pushRegistration.test.tsx:285`: the app shows
    - `tests/unit/App.pushRegistration.test.tsx:286`: on the tapped view
  - `src/services/__tests__/dateReminders.schedule.test.ts:415` (unit) routes a warm tap to Home for every onPushTap handler
    - `src/services/__tests__/dateReminders.schedule.test.ts:428`: a tapped reminder hands "home" to the tap handler
- **Gaps:**
  - Missing: A tapped push opens that view and its URL: The tap is hand-made in both tests (a stand-in plugin's listener called directly, and a stand-in push service inside App); no test taps a real notification in the iPhone app and checks which screen opens (check-pushed-streak.zsh taps a banner but only reads the dock's flame).
  - Missing: A tapped date reminder opens Home: The local-notifications plugin is a stand-in and the tap is hand-made; nothing schedules and taps a real date reminder in the iPhone app and checks Home opens.
  - Missing: A tap that arrives before the app is listening is held and delivered once: The tests show the web code holding a tap between its own listener and the app subscribing, but a tap that launched the app must first be kept by the native plugin until that listener exists, and nothing runs the real app to show a cold-start tap arriving.
  - Missing: A tap dismisses the welcome screen: The App test calls a stand-in push service's tap handler directly; the splash going away on that call is real, but no test shows a real notification tap in the iPhone app reaching it.

---

#### SHELL-27 (P2): While the app is open, a push shows a banner with sound, except a love note while Love Notes is on screen (sound and badge, no banner) and mood or poke/kiss (badge only). Every push sets the icon badge to the receiver's unread love-note count, 0 included; an older installed app shows badge only.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** The badge count is tested on the sender and against the real database. The banner, sound and badge-only choices are checked only by a Mac script that compiles the Swift rule and that CI never runs, and nothing checks the badge-only fallback for an older installed app.
- **Stated behaviours:**
  - ✅ While the app is open a push shows a banner with sound
  - ✅ A love note while Love Notes is on screen keeps sound and badge with no banner
  - ✅ A mood or poke/kiss shows badge only
  - ✅ Every push sets the icon badge to the receiver's unread love-note count, 0 included
  - ❌ An older installed app shows badge only
- **Tests:**
  - `scripts/push-presentation/main.swift:43` (unit, not run by CI) love_note (checks run by scripts/push-presentation/test.zsh)
    - `scripts/push-presentation/main.swift:44`: on Love Notes it gets sound and badge, no banner
    - `scripts/push-presentation/main.swift:57`: every other kind gets the banner on any screen
    - `scripts/push-presentation/main.swift:67`: mood and poke/kiss get the badge only
  - `tests/unit/App.pushRegistration.test.tsx:301` (component) says off on start, on when Love Notes opens, and off again when it closes
    - `tests/unit/App.pushRegistration.test.tsx:303`: App tells the shell Love Notes is off screen at start
    - `tests/unit/App.pushRegistration.test.tsx:306`: on screen when it opens
    - `tests/unit/App.pushRegistration.test.tsx:309`: off again when it closes
  - `supabase/functions/send-push/handler.test.ts:1018` (unit) every kind records the recipient's unread count as aps.badge, zero included
    - `supabase/functions/send-push/handler.test.ts:1027`: the badge equals the unread count for 0, 1 and 7, for every kind
  - `tests/api/push-love-note-trigger.spec.ts:444` (api) [P0] every push carries the partner's unread love notes, and opening Love Notes resets the count
    - `tests/api/push-love-note-trigger.spec.ts:484`: the first note carries badge 1
    - `tests/api/push-love-note-trigger.spec.ts:486`: the second carries 2
    - `tests/api/push-love-note-trigger.spec.ts:504`: a mood carries the same count
    - `tests/api/push-love-note-trigger.spec.ts:512`: after Love Notes is opened the next note carries 1
- **Gaps:**
  - Missing: No test checks that an installed app without the banner rule falls back to badge only (the presentationOptions setting in capacitor.config.ts).
- **Recommendation:** (unit) Given capacitor.config.ts, when its PushNotifications plugin settings are read, then presentationOptions equals ['badge'], so a shell without the PushPresentation rule shows the badge only.

---

#### SHELL-28 (P2): Settings › Notifications (iPhone app with push only) has nine switches — Love notes, Moods, Photos, Pokes and kisses, Dates, Partner requests, Nudges, Evening reminder, Both answered — plus Date reminders where the app supports them. A switch belongs to the account, so it applies on every device; the Settings row reads On, Off or Some (Off when iOS permission is denied), and each person can read and change only their own switches.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests check the ten switches, their names, the missing Date reminders case and the On/Off/Some row; a browser test drives the real page against the local database, and API and database tests prove each account reads and writes only its own row.
- **Stated behaviours:**
  - ✅ The Notifications row and page exist only in the iPhone app with push; a browser has neither
  - ✅ The page has nine switches named Love notes, Moods, Photos, Pokes and kisses, Dates, Partner requests, Nudges, Evening reminder, Both answered
  - ✅ Date reminders is added where the app supports them and absent where it does not
  - ✅ A switch is stored on the account, so it applies on every device
  - ✅ The Settings row reads On, Off or Some
  - ✅ The row reads Off when iOS permission is denied
  - ✅ Each person can read and change only their own switches
- **Tests:**
  - `src/components/Settings/__tests__/NotificationsPage.test.tsx:129` (component) has a Notify me about group of nine switches, then a Reminders group with Date reminders
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:138`: the ten switches in order
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:143`: nine in Notify me about
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:145`: Date reminders alone in Reminders
  - `src/components/Settings/__tests__/NotificationsPage.test.tsx:176` (component) has no Reminders group, Footnote or Date reminders switch without the local-notifications plugin
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:181`: no Date reminders switch
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:183`: nine switches remain
  - `src/components/Settings/__tests__/NotificationsPage.test.tsx:699` (unit) %s
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:716`: the summary reads On, Some or Off for each combination, Off when permission is denied
  - `src/components/Settings/__tests__/Settings.notifications.test.tsx:258` (component) has no Notifications row, and reads nothing
    - `src/components/Settings/__tests__/Settings.notifications.test.tsx:261`: no row without the push plugins
    - `src/components/Settings/__tests__/Settings.notifications.test.tsx:265`: and no read of the switches
  - `tests/e2e/settings/push-switches-daily.spec.ts:43` (e2e) [P1] shows Nudges, Evening reminder and Both answered, and no request names the two removed columns
    - `tests/e2e/settings/push-switches-daily.spec.ts:71`: nine switches on the real page
    - `tests/e2e/settings/push-switches-daily.spec.ts:73`: the three daily ones carry their names
    - `tests/e2e/settings/push-switches-daily.spec.ts:98`: a toggle is saved to the account's row on the server and shown
  - `tests/api/push-love-note-trigger.spec.ts:316` (api) [P0] a switch off stops the push on every device, and on restores it; no one else can touch the row
    - `tests/api/push-love-note-trigger.spec.ts:381`: one switch off silences both of the account's devices
    - `tests/api/push-love-note-trigger.spec.ts:409`: another account reads none of the row
    - `tests/api/push-love-note-trigger.spec.ts:417`: cannot update it
    - `tests/api/push-love-note-trigger.spec.ts:422`: cannot write a row for it

---

#### SHELL-29 (P2): The switches show the copy saved on the phone at once, then the server's, and cannot be toggled until one has answered ("Couldn't load your push settings." when neither can). Toggling offline is refused with a message and changes nothing, a failed save shows an error, a switch is locked while saving, and a notice shows when iOS notifications are off.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests render the real page and store and check each state the requirement names: the saved copy, the wait for an answer, the load-failure line, the offline refusal, the failed save, the lock while saving and the iOS notice (NotificationsPage.test.tsx:485).
- **Stated behaviours:**
  - ✅ The switches show the copy saved on the phone, usable, when the server cannot answer
  - ✅ The server's answer is shown once it arrives and is not overwritten by a late copy read
  - ✅ The switches cannot be toggled until the copy or the server has answered
  - ✅ "Couldn't load your push settings." shows when neither can answer
  - ✅ Toggling offline is refused with a message, sends nothing and changes nothing
  - ✅ A failed save shows an error and keeps the old state
  - ✅ A switch is locked while its save is in flight
  - ✅ A notice shows when iOS notifications are off
- **Tests:**
  - `src/components/Settings/__tests__/NotificationsPage.test.tsx:387` (component) shows the saved copy with the rows enabled and no offline line
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:396`: the rows are enabled from the saved copy
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:397`: and show its values
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:403`: with no server read
  - `src/components/Settings/__tests__/NotificationsPage.test.tsx:237` (component) keeps the rows disabled until the switches have loaded
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:248`: every row is disabled before an answer
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:252`: and enabled once it arrives
  - `src/components/Settings/__tests__/NotificationsPage.test.tsx:449` (component) disables the rows and says the settings could not be loaded
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:454`: the line reads "Couldn't load your push settings."
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:457`: the rows stay disabled
  - `src/components/Settings/__tests__/NotificationsPage.test.tsx:333` (component) offline: says so, sends nothing and changes nothing
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:340`: the offline message shows
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:343`: no save is sent
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:344`: the switch stays as it was
  - `src/components/Settings/__tests__/NotificationsPage.test.tsx:347` (component) a failed save keeps the old state and shows the error
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:355`: an alert box shows
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:356`: with the server's message
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:357`: the switch keeps its old state
  - `src/components/Settings/__tests__/NotificationsPage.test.tsx:287` (component) disables a row while its own save is in flight, and only that row
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:299`: the row is disabled while saving
    - `src/components/Settings/__tests__/NotificationsPage.test.tsx:302`: a second tap sends nothing

---

#### SHELL-30 (P2): On the website a new version never reloads an open page and shows no message. It takes over only when a freshly loaded page of the new version asks and it is the only open window; otherwise it waits until every window is closed.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** A browser test builds two copies of the site, serves them with a real service worker and checks every stated case: no reload, no message, refusal for an older page or a second window, take-over for the one new-build window and after all windows close.
- **Stated behaviours:**
  - ✅ A new version never reloads an open page
  - ✅ It shows no message
  - ✅ It does not take over when the page asking is of the older version
  - ✅ It takes over when a freshly loaded page of the new version asks and is the only open window
  - ✅ With a second window open it keeps waiting
  - ✅ Otherwise it takes over once every window is closed
- **Tests:**
  - `tests/e2e/offline/web-update-no-reload.spec.ts:282` (e2e) [P0] a build found mid-session waits, and the open page keeps its typed note
    - `tests/e2e/offline/web-update-no-reload.spec.ts:297`: the new build installs and waits
    - `tests/e2e/offline/web-update-no-reload.spec.ts:298`: no navigation happened
    - `tests/e2e/offline/web-update-no-reload.spec.ts:300`: no update toast
    - `tests/e2e/offline/web-update-no-reload.spec.ts:302`: no update wording on screen
    - `tests/e2e/offline/web-update-no-reload.spec.ts:308`: after the old page's ask the new build still waits
  - `tests/e2e/offline/web-update-no-reload.spec.ts:321` (e2e) [P0] one refresh lands on the new build with its worker in charge
    - `tests/e2e/offline/web-update-no-reload.spec.ts:337`: after one refresh nothing is waiting
    - `tests/e2e/offline/web-update-no-reload.spec.ts:344`: and no second load follows
  - `tests/e2e/offline/web-update-no-reload.spec.ts:353` (e2e) [P1] after every page closes the new worker is in charge on the next open
    - `tests/e2e/offline/web-update-no-reload.spec.ts:371`: after all pages close, the next open has nothing waiting
  - `tests/e2e/offline/web-update-no-reload.spec.ts:375` (e2e) [P1] an offline refresh of a window left on the older worker starts the app
    - `tests/e2e/offline/web-update-no-reload.spec.ts:395`: with two windows open the new build keeps waiting after the ask
  - `tests/e2e/offline/web-update-no-reload.spec.ts:407` (e2e) [P0] a launch straight after a deploy is taken over without a reload
    - `tests/e2e/offline/web-update-no-reload.spec.ts:427`: control changes to the new worker
    - `tests/e2e/offline/web-update-no-reload.spec.ts:428`: nothing is waiting
    - `tests/e2e/offline/web-update-no-reload.spec.ts:429`: the only load was the launch
  - `tests/unit/services/swTakeOver.test.ts:92` (unit) [a second window is open] keeps waiting
    - `tests/unit/services/swTakeOver.test.ts:97`: the worker does not take over with two windows

---

#### SHELL-31 (P1): The iPhone app checks for a new version at launch, on return to the front (at most once a minute) and every 10 minutes while open. It shows "Downloading update…" with a percentage that cannot be closed, then applies the update when the app is next backgrounded or relaunched; a failed check leaves the app as it is.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Unit tests run the real update code against a stubbed updater plugin and cover the three check moments and every failure, and component tests cover the download toast. The swap on backgrounding is done by the plugin itself; the tests prove only that the app queues the build for it (nativeUpdates.test.ts:118). Lowered from FULL by the independent second check.
- **Stated behaviours:**
  - ❌ The iPhone app checks for a new version at launch; the website never does
  - ✅ It checks again on a return to the front, at most once a minute
  - ✅ It checks every 10 minutes while open
  - ✅ "Downloading update…" shows with a percentage
  - ✅ The download toast cannot be closed
  - ❌ A downloaded build is queued so it applies at the next backgrounding or relaunch
  - ✅ A failed check or download leaves the app as it is
- **Tests:**
  - `tests/unit/services/nativeUpdates.test.ts:89` (unit) confirms the running bundle before checking for an update
    - `tests/unit/services/nativeUpdates.test.ts:94`: the running build is confirmed once
    - `tests/unit/services/nativeUpdates.test.ts:98`: latest.json is fetched at launch
  - `tests/unit/services/nativeUpdates.test.ts:345` (unit) checks again on a return to the front, at most once a minute
    - `tests/unit/services/nativeUpdates.test.ts:356`: no second request within a minute
    - `tests/unit/services/nativeUpdates.test.ts:361`: a request after a minute
  - `tests/unit/services/nativeUpdates.test.ts:365` (unit) checks every 10 minutes while the app is in front
    - `tests/unit/services/nativeUpdates.test.ts:368`: the timer uses the check interval
    - `tests/unit/services/nativeUpdates.test.ts:369`: which is 10 minutes
    - `tests/unit/services/nativeUpdates.test.ts:373`: a tick makes a second request
  - `tests/unit/services/nativeUpdates.test.ts:112` (unit) downloads a newer build with its checksum and queues it for the next launch
    - `tests/unit/services/nativeUpdates.test.ts:117`: the newer build is downloaded
    - `tests/unit/services/nativeUpdates.test.ts:118`: and queued as the next bundle
  - `tests/unit/services/nativeUpdates.test.ts:163` (unit) never throws when the network or the download fails
    - `tests/unit/services/nativeUpdates.test.ts:165`: a failed fetch resolves quietly
    - `tests/unit/services/nativeUpdates.test.ts:169`: a failed download resolves quietly
    - `tests/unit/services/nativeUpdates.test.ts:171`: nothing is queued
  - `src/components/shared/__tests__/UpdateToast.test.tsx:135` (component) follows the download percent
    - `src/components/shared/__tests__/UpdateToast.test.tsx:141`: the toast shows 12%
    - `src/components/shared/__tests__/UpdateToast.test.tsx:146`: then 87%
- **Gaps:**
  - Missing: The iPhone app checks for a new version at launch; the website never does: The website half holds (no updater loaded, no request), but the iPhone half is tested by calling the start function directly with the Capgo plugin as a stand-in: no test shows the app calls it at launch (src/main.tsx:21 has no test) and nothing runs the real shell.
  - Missing: A downloaded build is queued so it applies at the next backgrounding or relaunch: The tests only see the web code hand the downloaded build to a stand-in plugin (next()); the swap at the next backgrounding or relaunch is done by the native plugin, and nothing runs the real iPhone app to show it.

---

#### SHELL-32 (P2): When the download is ready, "Update ready — tap to restart" stays above the dock until tapped or closed, and the bell carries a dot and an "Update now" entry. Either opens "Update now? You may lose what you're doing.": Yes restarts on the new version, No leaves it for the next backgrounding, and a failed restart closes the dialog and keeps the bell entry.

- **Coverage:** FULL ✅
- **Priority basis:** inferred
- **Why:** Component tests cover the ready toast, the bell dot and entry, the dialog wording and its Yes, No and failed-restart paths; a unit test shows the update stays ready after a failed restart, which is what keeps the bell entry (nativeUpdates.test.ts:286).
- **Stated behaviours:**
  - ✅ "Update ready — tap to restart" shows above the dock when the download is ready
  - ✅ It stays until tapped or closed
  - ✅ The bell carries a dot and an "Update now" entry while an update is ready
  - ✅ A tap on the toast or on the bell entry opens the confirm dialog
  - ✅ The dialog reads "Update now?" and "You may lose what you're doing."
  - ✅ Yes restarts on the new version
  - ✅ No closes the dialog and leaves the update for the next backgrounding
  - ✅ A failed restart closes the dialog and keeps the bell entry
- **Tests:**
  - `src/components/shared/__tests__/UpdateToast.test.tsx:190` (component) keeps the ready toast up until it is tapped or closed
    - `src/components/shared/__tests__/UpdateToast.test.tsx:196`: the ready toast is still shown an hour later
  - `src/components/shared/__tests__/UpdateToast.test.tsx:213` (component) hides on a tap, opens the confirm dialog, and stays hidden after it closes
    - `src/components/shared/__tests__/UpdateToast.test.tsx:220`: a tap opens the confirm dialog
    - `src/components/shared/__tests__/UpdateToast.test.tsx:221`: and hides the toast
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:184` (component) lists the "Update now" entry while an update is ready, and keeps the dot
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:192`: the Update now entry is listed
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:195`: the bell dot shows
  - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:368` (component) closes and opens the confirm dialog when the entry is tapped, and keeps the dot
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:376`: the entry opens the confirm dialog
    - `src/components/Navigation/__tests__/NotificationsBell.test.tsx:377`: the dot stays
  - `src/components/shared/__tests__/UpdateConfirmDialog.test.tsx:60` (component) asks "Update now?" with its body and No before Yes, focus on No
    - `src/components/shared/__tests__/UpdateConfirmDialog.test.tsx:64`: the dialog is titled Update now?
    - `src/components/shared/__tests__/UpdateConfirmDialog.test.tsx:65`: with You may lose what you're doing.
    - `src/components/shared/__tests__/UpdateConfirmDialog.test.tsx:67`: buttons No then Yes
  - `src/components/shared/__tests__/UpdateConfirmDialog.test.tsx:133` (component) closes when the restart fails, so the update stays waiting
    - `src/components/shared/__tests__/UpdateConfirmDialog.test.tsx:139`: Yes tried the restart
    - `src/components/shared/__tests__/UpdateConfirmDialog.test.tsx:140`: the dialog closed when it failed

---

#### SHELL-33 (P1): With no connection a strip under the header (or under Settings' and Past questions' own bar) reads "Offline — You're offline. Showing saved data, which may be out of date." On reconnect it reads "Connecting… Reconnecting to the network..." for 1.5 seconds, then disappears; nothing shows while online.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Browser tests show the offline strip with its words, its place under the Settings bar, and that it is absent online and gone after reconnecting. The reconnecting words, the 1.5-second length and the Past questions placement are not asserted anywhere.
- **Stated behaviours:**
  - ✅ With no connection a strip shows reading "Offline" and "You're offline. Showing saved data, which may be out of date."
  - ✅ In Settings the strip sits right under Settings' own bar
  - ❌ On Past questions the strip sits under that page's own bar
  - ❌ On reconnect the strip reads "Connecting..." and "Reconnecting to the network..."
  - ❌ The reconnecting state lasts 1.5 seconds
  - ✅ After reconnecting the strip disappears
  - ✅ Nothing shows while online
- **Tests:**
  - `tests/e2e/offline/network-status.spec.ts:16` (e2e) [P0] 4.6-E2E-001 should show offline indicator when network is disconnected
    - `tests/e2e/offline/network-status.spec.ts:23`: no banner while online
    - `tests/e2e/offline/network-status.spec.ts:30`: the banner shows when offline
    - `tests/e2e/offline/network-status.spec.ts:31`: its label reads Offline
  - `tests/e2e/offline/network-status.spec.ts:37` (e2e) [P0] 4.6-E2E-002 should hide offline indicator when network reconnects
    - `tests/e2e/offline/network-status.spec.ts:49`: the banner shows offline
    - `tests/e2e/offline/network-status.spec.ts:57`: and is gone after reconnecting
  - `tests/e2e/offline/partner-offline-copy.spec.ts:29` (e2e) [P1] a linked user sees the saved partner offline, never the Connect UI
    - `tests/e2e/offline/partner-offline-copy.spec.ts:71`: the indicator is in its offline state
    - `tests/e2e/offline/partner-offline-copy.spec.ts:72`: and carries the full offline sentence
  - `tests/e2e/settings/settings-stack.spec.ts:43` (e2e) [P0] should push Photos as one history entry, save an offline choice and show it on the row after back
    - `tests/e2e/settings/settings-stack.spec.ts:78`: one banner shows offline in Settings
    - `tests/e2e/settings/settings-stack.spec.ts:79`: it is the element right after Settings' bar
  - `src/components/shared/__tests__/kitSurfaces.test.tsx:151` (component) shows connecting in accent with a spinning icon
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:157`: the indicator has a connecting state
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:159`: that shows a banner (its words are not checked)
  - `src/hooks/__tests__/useNetworkStatus.test.ts:215` (unit) should confirm online state after debounce period
    - `src/hooks/__tests__/useNetworkStatus.test.ts:224`: reconnecting starts on the online event
    - `src/hooks/__tests__/useNetworkStatus.test.ts:231`: online is confirmed once the timer has run
    - `src/hooks/__tests__/useNetworkStatus.test.ts:232`: and reconnecting ends (the 1.5 s length is not checked)
- **Gaps:**
  - Missing: No test checks the words "Connecting..." and "Reconnecting to the network..." on the strip.
  - Missing: No test pins the reconnecting state to 1.5 seconds; the hook test runs every timer rather than stepping the clock.
  - Missing: No test checks the strip under the Past questions page's own bar.
- **Recommendation:** (component) Given the indicator rendered offline with a faked clock, when the online event fires, then the strip reads "Connecting..." and "Reconnecting to the network...", is still shown after 1,499 ms and is gone after 1,500 ms.

---

#### SHELL-34 (P2): A crash outside a single screen (Home included) shows a full-screen card: "Something went wrong", the error text and Try Again. If the error text contains "Validation failed" or "Invalid" it reads "Invalid Data Detected" and adds "Clear Storage & Reload", which deletes the app's saved settings on the device and reloads.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Two component tests render the card on its own and check both headings, the error text and which buttons show. The button that deletes saved settings is never pressed, the second trigger word is untested, and nothing proves a Home crash reaches this card.
- **Stated behaviours:**
  - ✅ A caught crash shows a card with "Something went wrong", the error text and Try Again
  - ✅ An error text containing "Validation failed" reads "Invalid Data Detected" and adds "Clear Storage & Reload"; other errors do not get that button
  - ❌ An error text containing "Invalid" does the same
  - ❌ "Clear Storage & Reload" deletes the app's saved settings on the device and reloads
  - ❌ In the running app a crash outside a single screen, Home included, reaches this full-screen card
- **Tests:**
  - `src/components/shared/__tests__/kitSurfaces.test.tsx:181` (component) renders a kit card with an icon tile and a primary Try Again
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:189`: the heading reads Something went wrong
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:204`: the error text is shown
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:206`: Try Again is offered
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:207`: no Clear Storage & Reload for an ordinary error
  - `src/components/shared/__tests__/kitSurfaces.test.tsx:211` (component) offers a destructive Clear Storage & Reload for a validation error
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:218`: a "Validation failed" error reads Invalid Data Detected
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:219`: and offers Clear Storage & Reload
- **Gaps:**
  - Missing: No test taps "Clear Storage & Reload" and checks the saved settings are deleted and the page reloads.
  - Missing: No test uses an error whose text contains "Invalid" without "Validation failed".
  - Missing: No test crashes Home (or anything outside a single screen) in the running app and checks this card appears; the card is only rendered on its own.
- **Recommendation:** (component) Given the error boundary around a child that throws Error('Invalid settings'), with the 'my-love-storage' key saved and the page reload stubbed, when Clear Storage & Reload is tapped, then the heading read Invalid Data Detected, the key is removed and reload is called once.

---

#### SHELL-35 (P2): A crash inside any screen other than Home shows a card in the page with the dock still usable: "Error loading <screen>", the error text, Try Again and Go Home. While offline it reads "Can't load this page offline" instead, and it clears on moving to another screen.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** A browser test breaks the Mood screen two ways and checks the in-page card, its wording, the visible dock and Go Home. The offline wording is proven only for a failed file load, not for a crash while the device reports no connection, which is the other way the code reaches it.
- **Stated behaviours:**
  - ✅ A crash inside a non-Home screen shows a card in the page while the dock stays visible
  - ✅ The card reads "Error loading <screen>" with the error text
  - ✅ Try Again and Go Home are offered, and Go Home returns to Home
  - ✅ When the screen's files cannot load it reads "Can't load this page offline" instead, without the error text
  - ❌ While the device itself is offline, any screen crash reads "Can't load this page offline"
  - ✅ The card clears on moving to another screen
- **Tests:**
  - `tests/e2e/home/error-boundary.spec.ts:40` (e2e) [P0] shows the view error and keeps the dock when a view throws while loading
    - `tests/e2e/home/error-boundary.spec.ts:58`: the in-page error card shows
    - `tests/e2e/home/error-boundary.spec.ts:59`: its heading names the screen
    - `tests/e2e/home/error-boundary.spec.ts:60`: it prints the error text
    - `tests/e2e/home/error-boundary.spec.ts:61`: the dock is still visible
  - `tests/e2e/home/error-boundary.spec.ts:64` (e2e) [P0] shows the offline fallback when a view module fails to load, and Go Home returns home
    - `tests/e2e/home/error-boundary.spec.ts:77`: the heading reads Can't load this page offline
    - `tests/e2e/home/error-boundary.spec.ts:78`: the dock is still visible
    - `tests/e2e/home/error-boundary.spec.ts:84`: Go Home makes Home the current view
    - `tests/e2e/home/error-boundary.spec.ts:86`: and the card is gone
  - `src/components/shared/__tests__/kitSurfaces.test.tsx:267` (component) renders the view error on a kit card with primary Try Again and secondary Go Home
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:277`: heading Error loading photos
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:283`: the error text
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:285`: Try Again
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:287`: Go Home
  - `src/components/shared/__tests__/kitSurfaces.test.tsx:299` (component) renders the offline message for a chunk load failure
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:306`: a failed file load reads Can't load this page offline
    - `src/components/shared/__tests__/kitSurfaces.test.tsx:307`: with no error text
- **Gaps:**
  - Missing: No test puts the device offline (navigator.onLine false) with an ordinary screen crash and checks the offline wording; only a failed file load is tested.
- **Recommendation:** (component) Given navigator.onLine is false and a screen that throws Error('render failed'), when the view error boundary catches it, then the heading reads "Can't load this page offline" and the error text is not shown.

---

#### SHELL-36 (P2): On the live website (not the iPhone app, not development) the app's files are saved on the device. A page load tries the network first and falls back to the saved app when the network fails or takes over 3 seconds; images and fonts are kept up to 30 days.

- **Coverage:** PARTIAL ⚠️
- **Priority basis:** inferred
- **Why:** Unit tests cover network-first loading with both fallbacks, including the 3-second limit, and a browser test proves a built copy starts and loads a screen offline. The 30-day image and font limit and the rule about where the worker is registered have no test.
- **Stated behaviours:**
  - ✅ On a production build the app's files are saved on the device and serve an unopened screen offline
  - ❌ The files are not saved in the iPhone app or in development
  - ✅ A page load tries the network first
  - ✅ It falls back to the saved app when the network fails
  - ✅ It falls back to the saved app when the network takes over 3 seconds
  - ❌ Images and fonts are kept up to 30 days
- **Tests:**
  - `tests/unit/services/swNavigation.test.ts:96` (unit) [online] answers from the network and never reads the saved page
    - `tests/unit/services/swNavigation.test.ts:99`: the network answer is returned
    - `tests/unit/services/swNavigation.test.ts:102`: the saved page is not read
  - `tests/unit/services/swNavigation.test.ts:105` (unit) [offline] answers with this worker's precached index.html
    - `tests/unit/services/swNavigation.test.ts:108`: a failed network returns the saved page
    - `tests/unit/services/swNavigation.test.ts:110`: read from this worker's own saved files
  - `tests/unit/services/swNavigation.test.ts:121` (unit) [network slower than 3 s] answers with the precached index.html
    - `tests/unit/services/swNavigation.test.ts:127`: no fallback at 2,999 ms
    - `tests/unit/services/swNavigation.test.ts:130`: the saved page at 3,000 ms
  - `tests/e2e/offline/web-update-no-reload.spec.ts:375` (e2e) [P1] an offline refresh of a window left on the older worker starts the app
    - `tests/e2e/offline/web-update-no-reload.spec.ts:403`: an offline refresh of a built copy still starts the app
    - `tests/e2e/offline/web-update-no-reload.spec.ts:257`: and an unopened screen loads from the saved files (helper assertion)
- **Gaps:**
  - Missing: No test checks the 30-day limit for saved images and fonts; the expiry setting is replaced by an empty stand-in in every service worker test.
  - Missing: No test checks that the saved-files worker is registered only on the live website and not in the iPhone app or in development (the choice made in src/main.tsx).
- **Recommendation:** (unit) Given the service worker loaded with the expiry plugin and route registration captured, then the image and font route uses the static-assets cache with a maximum age of 2,592,000 seconds (30 days) and matches only requests whose destination is image or font.


## PHASE 2: QUALITY GATE DECISION

### Evidence Summary

- **Test execution:** this trace is static and ran no tests. The `Tests` workflow on main finished with `success` on `bbb2260d` (run created 2026-12-03T19:48:35Z).
- **NFR assessment:** none found under `test-artifacts/nfr/`.
- **Flakiness:** not assessed.
- **Live verification results:** none recorded.

### Decision Criteria Evaluation

| Criterion | Threshold | Actual | Status |
| --- | --- | --- | --- |
| P0 coverage | 100% | 33% (9/27) | NOT MET |
| P1 coverage | 90% target, 80% minimum | 51% (45/88) | NOT MET |
| Overall coverage | 80% minimum | 51% (87/169) | NOT MET |

Gate policy: all four thresholds come from the skill defaults.

### GATE DECISION: FAIL

### Rationale

P0 coverage is 33% (required: 100%). 18 critical requirement(s) below FULL coverage. Rule 1 decides the gate. P1 (51%) and overall coverage (51%) are also under their minimums, so closing the P0 gaps alone would still leave a FAIL.

### What a PASS needs

- **P0:** all 18 items above brought to FULL.
- **P1:** 35 more items at FULL to reach the 90% target (26 more for the 80% minimum), out of the 43 below FULL.
- **Overall:** 49 more items at FULL to reach 80%; the P0 and P1 items above count towards it and together exceed it.
- **iPhone shell.** Two P0 items (AUTH-15, SHELL-25) reach FULL only through a test that runs native code, such as a Mac-compiled Swift test like `scripts/pushed-streak/test.zsh` or a simulator check. The six P1 shell items (HOME-29, HOME-30, NOTES-21, SHELL-24, SHELL-26, SHELL-31) can be left out and the P1 target still reached: 43 minus 6 leaves 37, and 35 are needed.

### Waiver Register Review

No waiver register found at `_bmad-output/test-artifacts/gate-waivers.md`.

### Next Steps

1. Turn the 18 P0 gaps and 35 of the P1 gaps into stories.
2. Re-run this trace after epic 17 lands, since it changes about 43 tests.

## Related Artifacts

- Machine-readable summary: `_bmad-output/test-artifacts/trace/e2e-trace-summary-system.json`
- Gate decision: `_bmad-output/test-artifacts/trace/gate-decision-system.json`

## Gate Decision Summary

```text
GATE DECISION: FAIL

Coverage Analysis:
- P0 Coverage: 33% (Required: 100%) -> NOT_MET
- P1 Coverage: 51% (PASS target: 90%, minimum: 80%) -> NOT_MET
- Overall Coverage: 51% (Minimum: 80%) -> NOT_MET

Decision Rationale:
P0 coverage is 33% (required: 100%). 18 critical requirement(s) below FULL coverage.

Critical Gaps: 18 (P0 criteria below FULL coverage)

GATE: FAIL - Release BLOCKED until coverage improves
```
