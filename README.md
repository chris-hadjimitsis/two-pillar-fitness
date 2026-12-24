# Two Pillars

A workout tracker and a macro tracker: https://two-pillar-fitness-production.up.railway.app

## Using it

There are no accounts and no sign-up. Open the link and start logging.

On a phone, add it to your home screen first (iPhone: Share, then Add to Home Screen. Android: menu, then Add to Home screen), and always open it from that icon.

At the top, pick **Training** or **Nutrition**. Use **‹** and **›** to change day, and tap the date to return to today.

### Training

1. Type an exercise under **Add exercise** and tap **Add**.
2. Enter the weight and reps for each set. It saves as you type.
3. Tap **+ Set** for another set. It copies the one above.
4. **Last:** shows what you did the previous time. Tap the exercise name for its full history.
5. **−** removes a set. **✕** removes the exercise.

**Units** at the bottom switches between kg and lb. It only changes the label and does not convert numbers you already logged.

### Nutrition

1. Tap the calorie total to set your daily calorie, protein, carb and fat goals.
2. Tap **+** next to a meal.
3. Search for a food, pick it and enter the grams. Or tap **Manual** and type the totals yourself.
4. Foods you have logged before appear at the top.
5. Tap a logged food to change it. **✕** removes it.

Search results come from [Open Food Facts](https://world.openfoodfacts.org), a public database anyone can edit, so check them against the label.

## Your data

Everything is stored in the browser on your device.

- It does not sync between phones, computers or browsers.
- Clearing browser or site data deletes it. There is no backup or recovery.
- Safari can delete data for sites you haven't visited in a while. Adding the app to your home screen avoids this.

## Running it (owner)

There is no admin panel. You cannot see, edit or reset anyone's logs, because they never reach a server.

To share the app, send people the link.

It is one Railway service, `two-pillar-fitness`, with no database. Merging a change into `main` deploys it.

| File | What it holds |
| --- | --- |
| `index.html` | Page layout |
| `style.css` | Look |
| `app.js` | Behaviour, the default goals and the suggested exercise list |

To run it on your computer: `python3 -m http.server 8080`, then open http://localhost:8080.
