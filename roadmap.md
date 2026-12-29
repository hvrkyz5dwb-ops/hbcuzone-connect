# Roadmap

- [x] Create the authorized PlugU V2 draft; stop V2 work if isolated test-data setup fails
- [ ] PlugU V2 — private sandbox: draft agent is checking isolation and implementing the full brief; waits on its report, no production rollout
- [ ] V2 authentication/onboarding follow-up: user must submit the new brief in the isolated draft's own chat; no main-app changes
- [x] Approved live privacy fixes: restrict individual follows/likes and organization emails; preserve directory/counts; five regression tests, browser guest gate, production build and independent review passed; all three findings closed

- [x] Audit placeholder content and unfinished visible features
- [x] Add guest entry and public browsing without redirect loops
- [x] Gate account-only actions with return-to-screen sign-in prompt
- [x] Remove incomplete content and unsafe image fallbacks
- [x] Verify clean install, guest routes, authenticated safety flows, images, iPad layouts
- [x] Run production build and report changed files
- [x] Change the Home greeting from “Built for HBCU Students” to “Hello {student name}”
- [ ] Commerce hub: listing photos uploaded to real storage so listings appear on Market (blocked: public image hosting setting)
- [ ] Commerce hub: honest "payments not set up" state at checkout; payment-success verifies the order
- [x] Map center P to the image-led campus discovery screen and restyle Market / Explore with category circles and verified seller cards
- [x] Replace Live Map with PlugU Now: tabs Available now / Just posted / Tonight / Requests; one action per card (Book, Buy, RSVP, Make an offer); verified profile, price, school/area, last updated; availability only seller-chosen
- [ ] Security: stop profile emails being readable by visitors and other users
- [x] Apply the selected purpose-first luxury system across Home, PlugU Now, Campus, Market, and Me
- [x] Verify every bottom destination on phone and iPad layouts
