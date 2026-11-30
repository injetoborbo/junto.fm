"use strict";

const { safeAppReturnTo, returnWithStatus } = require("./oauth-return");

function safeSpotifyReturnTo(value) {
  return safeAppReturnTo(value, "/feed");
}

function spotifyReturnLocation(returnTo, status) {
  return returnWithStatus(returnTo, "spotify", status, "/feed");
}

module.exports = { safeSpotifyReturnTo, spotifyReturnLocation };
