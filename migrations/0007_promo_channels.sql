ALTER TABLE promo_items ADD COLUMN channel TEXT NOT NULL DEFAULT 'screen' CHECK (channel IN ('carousel', 'screen'));

INSERT INTO promo_items (id, title, kind, asset, poster, seconds, rank, enabled, version, channel)
SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-' ||
       lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(6))),
       title, 'image', poster, poster, 8, rank, enabled, version, 'carousel'
FROM promo_items WHERE channel = 'screen';

CREATE INDEX promo_items_channel_order ON promo_items(channel, rank, id);
