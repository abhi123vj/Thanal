# Firebase emulators for development and tests. Never deployed.
FROM node:22-alpine
RUN apk add --no-cache openjdk25-jre-headless \
  && npm install -g firebase-tools@16.0.1 \
  && firebase setup:emulators:firestore
WORKDIR /firebase
# The "demo-" prefix guarantees that no real project can be reached.
CMD ["firebase", "emulators:start", "--project", "demo-thanal", "--only", "auth,firestore"]
