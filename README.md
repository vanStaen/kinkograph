# kinkograph.com

Photo gallery

### Requirements

Node.js 22 or newer (see `.nvmrc`; with nvm: `nvm install && nvm use`). On an older version the server stops at startup with a clear message, and `npm install` warns (`EBADENGINE`).

### Help from the internet

# Gallery

Gallery v1 based on css from https://css-tricks.com/seamless-responsive-photo-grid/
Gallery v2 and v3 based on css from https://css-tricks.com/piecing-together-approaches-for-a-css-masonry-layout/

# PWA

A2HS (Add2HomeScreen) https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Add_to_home_screen

# Image fingerprints

https://medium.com/nerd-for-tech/detect-duplicate-images-with-perceptual-hashing-and-map-data-structure-in-node-js-e4a65bf5f10a

### Ressources

### Email API : SendGrid

Mail are send voia the SendGrid Api. To integerate the API into node,the package `@sendgrid/mail` is used. See its use in the Mail Service (API/Service). More in the documentation under https://app.sendgrid.com/

Some detail about the pricing and availibility of Sendgrid: https://elements.heroku.com/addons/sendgrid (free up to 12 000 email per month).

Track email sent: https://app.sendgrid.com/email_activity

The texts of the emails (password recovery, email verification, the notice to the admin, the free-form admin message) can be edited by an admin in the **Emails** tab of the admin page. The defaults and the shared layout are in `server/lib/emailTemplates.js`; the edited versions are stored in the `emailtemplates` table. The defaults are sent whenever a template was never edited or the table can't be read.

### Marketing (kindof)

Good description and explaination about what is Erotic photography:

- https://redsashphotography.com/erotic-photography
- https://scene360.com/art/105129/erotic-photographers/
