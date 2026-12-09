# kinkograph.com

Photo gallery

### Requirements

Node.js 22 or newer (see `.nvmrc`; with nvm: `nvm install && nvm use`). On an older version the server stops at startup with a clear message, and `npm install` warns (`EBADENGINE`).

### Admin: Danger tab

The last tab of the admin page (`/admin?tab=danger`) holds the actions that
affect every user:

- **Offline for maintenance**: every visitor and user but the admins sees the
  maintenance page, and the API (`/user`, `/mail`, `/tags`, `/pictures`,
  `/collections`) answers `503`. `/auth` stays open so that an admin can log
  in, as do `/admin`, `GET /maintenance` and `/healthcheck`. The state is in
  the `appsettings` table (key `maintenance`); to turn it off by hand:
  `DELETE FROM appsettings WHERE key = 'maintenance';`.
- **Delete archived accounts** archived for more than 30, 60, 120 or 365 days
  (`users."archivedAt"`).
- **Database backups**: every table in one JSON file, in the bucket
  `cvs-database-backups` (or `S3_BUCKET_BACKUPS`) under `kinkograph/`. Every
  backup is kept. A restore replaces all the content of the database in one
  transaction, after saving the current content in a `_before-restore`
  backup, and refuses a backup without an admin user.

The backups use the AWS key of the photos (`AWS_ACCESS_KEY`,
`AWS_ACCESS_SECRET_KEY`), which needs on `cvs-database-backups`:
`s3:ListBucket` (prefix `kinkograph/`), and `s3:PutObject`, `s3:GetObject`,
`s3:DeleteObject` on `kinkograph/*`. Optional: `S3_BUCKET_BACKUPS` (another
bucket), `S3_BACKUP_REGION` (when the bucket is not in `eu-central-1`).

### Profiles

Every user has a profile page at `/profile/<username>` (`/profile` opens
one's own; the menu links to it). It shows the user's names and avatar, how
many pictures they have online, their followers, who they follow and their
friends.

- **On one's own profile**: upload an avatar, upload pictures, and see the
  pictures waiting for moderation (they can be withdrawn until reviewed) and
  the ones online. Friend requests are answered in the Friends tab.
- **On someone else's profile**: their activity (new friendships, pictures
  put online, pictures added to their favorites, grouped by day), who they follow and their friends. A user
  with an account can follow them, and ask to be friends (or accept/decline
  their request). Guests can look at profiles, without the 18+ pictures, and
  can't follow anyone.
- **Collections are private**: they never show on a profile.

Uploaded pictures wait in the moderation queue of the admin page (no tags)
until an admin tags them; a user (not an admin) can have at most 30 pictures
waiting. Each picture is stored in the folder of its uploader in the photos
bucket (`<userId>/<key>`, `pictures."userId"`); the pictures uploaded before
the uploader was recorded stay in the folder `1/`.

The avatars are in the users bucket, `kinkograph-users-bucket` (or
`S3_BUCKET_USERS`), under `<userId>/avatar_<uuid>.jpg`: cropped to a square,
320×320 JPEG. The previous one is deleted on change. The AWS key needs
`s3:PutObject`, `s3:GetObject` and `s3:DeleteObject` on that bucket.

The follows and friendships are in the `follows` and `friendships` tables,
deleted with either account. The favorites stay in `users.favorites`; when
each picture was added to them is in `favoriteevents` (written when the
favorites are saved, deleted when a picture leaves them, or with the account
or the picture). The favorites added before this table existed have no date,
so they never show in the activity. Only online pictures show, and no 18+
picture for guests.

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
