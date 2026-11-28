/**
 * Help Center screenshot switch.
 *
 * Guides ship with clearly marked screenshot placeholders. To add a real
 * screenshot, capture it from a demo account (fake serials and names only),
 * save it as img/help/<shot-id>.png, and add its pixel size below:
 *
 *   screenshots: { "af-02-form-basic": { src: "/img/help/af-02-form-basic.png", width: 1280, height: 800 } }
 *
 * Set showPlaceholders to false to hide any placeholder that has no image yet.
 * The shot ids and what each one must show are listed in
 * docs/help-center-screenshots.md.
 */
module.exports = {
  showPlaceholders: false,
  screenshots: {}
};
