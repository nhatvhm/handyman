# React Minor Repairman (TypeScript)

This is a minimal Create React App style starter (TypeScript / .tsx) with:
- EN / VN localization (react-i18next), default language **EN**
- Material UI responsive header and navigation
- "Login with Pi" button placeholder (no Pi SDK included) pointing to REACT_APP_BACKEND_URL + /auth/pi
- Basic unit test with React Testing Library

## Setup

1. Start project, then:
```
change info in the .env file
# edit .env if needed
# edit entrypoint.sh if needed
# make dapp.service if needed
npm install
npm start
```

2. Run tests:
```
npm test
```

Notes:
- The repo intentionally does NOT include Pi Network JS SDK.
- Change default language in `src/i18n.ts` or toggle in the header.
