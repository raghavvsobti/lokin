# Memories, talking points, stories and media (15 Dec 2026)

Three new parts and one media upgrade. Routes added: Memories, MemoryEdit, Stories, Story, StoryEdit.

- A memory is a small moment: a line or two, a date, people, an optional place, photos and videos.
- A talking point belongs to a person: something to bring up next time. Ticked off after a call.
- A story is a longer piece you write once and come back to: title, body, date or period, people, place, tags, photos and videos. It may link to memories and to journal days, but needs neither. It can be shared.
- Media: videos join photos. Audio and video can be scrubbed forward and back. A squad photo is cropped square when it is picked.

## Media

Photos and videos are picked together with `pickMedia` (up to 10, photos become 1,600 px JPEGs, videos are copied as they are, up to 200 MB each). Audio and video play with a seek bar that you drag forward and back. A seek earns no zen minutes. A squad photo is cropped square by the system picker, and Adjust photo lets you drag and pinch it into its circle when the system crop was skipped. P is the priority.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| MEDIA-01 | P1 | unit | A picked video | Import | Copied as is with mime, size, width, height and `durationMs` |
| MEDIA-02 | P1 | unit | The mixed picker | Open | Asks for images and videos, up to `max`, default 10 |
| MEDIA-03 | P1 | unit | A photo and a video picked together | Import | Same order, the photo is a JPEG, the video untouched |
| MEDIA-04 | P1 | unit | A video over 200 MB in a batch | Import | `too-big` and nothing is kept |
| MEDIA-05 | P1 | unit | A dismissed picker, a refused permission, a crash | Import | `cancelled`, `denied`, `io` |
| MEDIA-06 | P2 | unit | A video whose mime is not video | Import | `unsupported` |
| MEDIA-07 | P1 | unit | `pickMediaSome` with one file too big | Import | The others are kept and the count of failures is returned |
| MEDIA-08 | P2 | unit | A video file with no mime | Import by uri | The mime comes from the extension |
| MEDIA-09 | P2 | unit | A video picked into a draft | Commit | It moves into its feature with `durationMs` |
| MEDIA-10 | P1 | unit | `crop: 'square'` | Pick a photo | Picker asked for editing, aspect 1:1, one photo |
| MEDIA-11 | P2 | unit | No `crop` | Pick a photo | The picker is not asked to edit |
| MEDIA-12 | P2 | unit | `crop: 'square'` | Take a photo | Camera asked for editing, aspect 1:1 |
| MEDIA-13 | P1 | screen | Photos and videos in a strip | Read the tiles | "Photo 1 of 3", "Video, 0:42, 2 of 3" |
| MEDIA-14 | P1 | screen | A video and a tiny size | Render | Dark tile with the length, at least 72 high |
| MEDIA-15 | P1 | screen | A strip with Add and remove | Tap Add, tap a remove button | Add is called, remove hands back that item |
| MEDIA-16 | P2 | screen | A strip with no callbacks | Render | No Add tile and no remove buttons |
| MEDIA-17 | P1 | screen | Two photos | Open one, use the arrows, Close | The viewer moves between them and closes |
| MEDIA-18 | P2 | screen | One photo | Open it | No arrows |
| MEDIA-19 | P1 | screen | A video | Open it, Play, jump 10 seconds | Plays, shows time, moves 10 seconds either way and stops at 0 |
| MEDIA-20 | P1 | screen | A video open | Drag the seek bar and let go | The player seeks once, on release |
| MEDIA-21 | P1 | screen | An audio ref | Press Play | The row plays, shows Pause and the time |
| MEDIA-22 | P1 | screen | An audio ref | Drag forward then back | It seeks to each place on release |
| SCRUB-01 | P1 | unit | 1:05 of 4:45 | Read the bar | `1:05` left and `-3:40` right |
| SCRUB-02 | P1 | screen | A bar | Drag | The dragged time shows and `onSeek` is called once, on release |
| SCRUB-03 | P1 | screen | A bar | Tap | It seeks to that place |
| SCRUB-04 | P2 | screen | A bar | Drag past either end | It stays between 0 and the length |
| SCRUB-05 | P2 | screen | A bar | The touch is taken away | No seek |
| SCRUB-06 | P1 | screen | A screen reader | Increment or decrement | Moves 15 seconds, value reads "1 minute 5 seconds of 4 minutes 25 seconds" |
| SCRUB-07 | P2 | screen | A bar near an end | Increment or decrement | Stops at the end |
| SCRUB-08 | P1 | screen | A bar | Measure | Touch area at least 44 high, thumb at least 28 |
| SCRUB-09 | P3 | screen | A length of 0 | Touch | No seek |
| CROP-01 | P1 | unit | A photo with no focus | Lay it out | Centred cover crop as before |
| CROP-02 | P1 | unit | A focus point and any size or zoom | Lay it out | The point is in the middle of the circle |
| CROP-03 | P2 | unit | A zoom of 2 | Lay it out | The photo is twice as big |
| CROP-04 | P1 | unit | A point near the edge | Clamp | Pulled in so the circle is full of picture |
| CROP-05 | P2 | unit | Zoom 0.2, 99 or not a number | Clamp | Between 1 and 4 |
| CROP-06 | P1 | unit | A drag of the picture | Move the focus | The opposite way, in circle pixels |
| CROP-07 | P2 | unit | A huge drag | Move the focus | It stays on the picture |
| CROP-08 | P2 | unit | A zoom back out | Move the focus | Pulled back inside |
| CROP-09 | P1 | screen | New person | Press Add photo | Picker asked for a 1:1 crop of one photo |
| CROP-10 | P1 | screen | New person | Press Take a photo | Camera asked for the same crop |
| CROP-11 | P1 | screen | A face with no focus | Render | Cover crop, as before |
| CROP-12 | P1 | screen | A face with a focus | Render | The point is in the middle |
| CROP-13 | P1 | screen | A wide photo picked | Drag in Adjust photo, Use this, save | `photoFocus` is saved on the person |
| CROP-14 | P2 | screen | A square photo picked | Wait | Adjust photo does not open |
| CROP-15 | P2 | screen | Adjust photo open | Zoom with buttons and a pinch | Zoom stays between 1 and 4 |
| CROP-16 | P1 | screen | A person with a focus | Press Adjust photo | Opens at their framing, saves the new one |
| CROP-17 | P1 | screen | A person saved before this change | Save without edits | Photo and no focus are unchanged |
| ZEN-Scrub-01 | P1 | screen | A playing session | Open | A seek bar between the orb and the buttons with time and time left |
| ZEN-Scrub-02 | P1 | screen | The bar | Drag and release | The player moves once, on release |
| ZEN-Scrub-03 | P2 | screen | Playing | Time passes | The bar follows |
| ZEN-Scrub-04 | P1 | screen | 10 s played, then a seek 5 minutes on | Play 5 s more | Credit is about 15 s, the jump earns nothing |
| ZEN-Scrub-05 | P2 | screen | The player | Press minus and plus 15 | Seeks 15 seconds each way |

## Memories and talking points

A memory is a small moment: a line of text, a day, the people who were there, an optional place, photos and an optional link to that day's journal page. Memories live in their own store and show on Memories, grouped by month. A talking point is a line to bring up next time you talk to a person. It lives on that person in the squad store as an optional `talk` list, so older saved people need no migration. Today shows "On this day" for a memory from the same day in an earlier year. The one evening journal ping also offers a memory when nothing is saved today. P is the priority.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| MEM-01 | P0 | unit | Empty store | add with blank text, then with text, people and place | Blank saves nothing. The other is trimmed, dated today, people de-duplicated |
| MEM-02 | P0 | unit | One memory | update text and place, then blank text, then blank place | Changes apply. Blank text is refused. Blank place clears it |
| MEM-03 | P0 | unit | One memory | remove, then restore | Soft delete leaves the row and hides it. Restore shows it again |
| MEM-04 | P1 | unit | Three memories on different days | list live memories | Newest day first |
| MEM-05 | P0 | unit | First run | read the seed | Six memories, no photos, one on today a year ago, real squad ids, differs from empty |
| MEM-06 | P1 | unit | Memories over three months | group by month | Newest month first, each with its memories |
| MEM-07 | P0 | unit | Memories with places and people | search text, place, a name, two words | Every word must match text, place or a person name, any case. Blank keeps all |
| MEM-08 | P1 | unit | A memory with people and a place | build the meta line | `14 Dec · with Asha · Dubai`. Missing parts are left out |
| MEM-09 | P0 | unit | Memories on today in earlier years and this year | find On this day | Earlier years only, with the number of years. This year is excluded |
| MEM-10 | P1 | unit | A memory on 29 Feb 2024 | match 28 Feb 2025, 1 Mar 2025, 29 Feb 2028 | Matches 28 Feb in a common year and 29 Feb in a leap year |
| MEM-11 | P2 | unit | A memory today, one removed | check for a memory today | Only a live one counts |
| MEM-12 | P0 | unit | No page and no memory today | plan the journal ping | One ping, body "Two lines is enough. Or save one memory.", opens Journal |
| MEM-13 | P1 | unit | A memory today, or a page today | plan the journal ping | Body stays "Two lines is enough." |
| MEM-15 | P2 | unit | A memory with a journal day | read it back | The journal day is kept |
| MEM-20 | P1 | screen | No memories | open Memories | "Save the first one. A line is enough." and Save a memory opens MemoryEdit |
| MEM-21 | P0 | screen | Sample data | open Memories | "6 kept", month heading, meta line and text |
| MEM-22 | P0 | screen | Sample data | type a place, a name, nonsense in search | The list narrows, then says nothing matches |
| MEM-23 | P1 | screen | Sample data | tap a memory | MemoryEdit opens with its id |
| MEM-24 | P1 | screen | Opened with a person | open Memories, then Show all | Only their memories, then all |
| MEM-30 | P0 | screen | New memory | Save with no text | "Write a line first." and nothing saved |
| MEM-31 | P0 | screen | New memory | write, pick a person, set a place, Save | Memory saved with today, person and place. Toast "Memory saved." and back |
| MEM-32 | P1 | screen | Opened with a person | write and Save | That person is preselected and saved |
| MEM-33 | P0 | screen | An existing memory | edit and Save, then Delete and confirm, then Undo | Text changes. Delete asks first, removes it, Undo brings it back |
| MEM-34 | P1 | screen | A missing id | open MemoryEdit | "This isn't here anymore." |
| MEM-35 | P1 | screen | A journal page for today | switch on the link and Save | The memory keeps the journal day |
| MEM-36 | P2 | screen | No journal page for the day | open MemoryEdit | No link row |
| MEM-37 | P0 | screen | Photo picker returns one photo | Add photos, remove it, add again, Save | Thumbnail shows, remove works, the memory keeps the photo |
| MEM-38 | P2 | screen | 13 people | open MemoryEdit and search people | A search field filters the chips |
| MEM-40 | P0 | screen | Sample data | open Asha | "Memories with Asha" lists hers, See all opens Memories for her, Save a memory with Asha opens MemoryEdit for her |
| MEM-50 | P0 | screen | A memory from this day last year | open Today | "On this day, 1 year ago", the text and Open. No Send to without one person with a phone |
| MEM-51 | P0 | screen | The memory has one person with a phone | tap Send to Asha | WhatsApp opens with the memory text and her number |
| MEM-52 | P1 | screen | Nothing on this day, one memory from today | open Today | No On this day card |
| TALK-01 | P0 | unit | Sample data | addTalk blank, then with spaces | Blank adds nothing. Text is trimmed and gets an id and a time |
| TALK-02 | P0 | unit | A talking point | doneTalk true, false, then removeTalk | Done moves it out of open. Un-done puts it back. Remove drops it |
| TALK-03 | P1 | unit | First run | read the seed | Two people have talking points, the rest none |
| TALK-04 | P0 | screen | Asha has two open points | tick one, open the "1 done" line, tick it again | It moves to "1 done", expands, and returns to open |
| TALK-05 | P0 | screen | Asha's page | type in Add a talking point and press Add | The point shows and the field clears |
| TALK-06 | P1 | screen | Asha's page | hold a point and confirm Remove | It asks first, then the point is gone |
| TALK-07 | P0 | screen | Asha has open points | press We spoke | "Spoke to Asha" opens with the points as ticks, the call is logged, the Undo toast stays. Ticking marks it done |
| TALK-08 | P0 | screen | The Spoke to sheet is open | write a line and press Save as memory | A memory with Asha for today is saved |
| TALK-09 | P0 | screen | The Spoke to sheet is open | press Ask next time empty, then with a line | Empty asks for a line. A line becomes a talking point |
| TALK-10 | P1 | screen | A person with no points | press We spoke, then Done | The sheet still opens and Done closes it |

## Stories

A story is a longer piece you write once and come back to. It has a title, a body, a day or a stretch, people, a place, tags, photos and videos. It may link to memories and journal days but needs neither. The list searches and filters by tag, a story opens as a reading page, and it can be shared as text, sent on WhatsApp or shared as a photo or video. From memories starts a story from the ones you pick. Removing a story never deletes a file a memory still uses. P is the priority.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STORY-01 | P0 | unit | A new story | add with blank, then real, values | Blank title or body saves nothing. Else it is trimmed, people and tags are de-duplicated and a stretch of one day is a day |
| STORY-02 | P1 | unit | A saved story | update with new fields, blanks, a media list without the cover, a reversed stretch | Fields change, a blank title or body is refused, a cover that is no longer in the media is dropped, the stretch is put in order |
| STORY-03 | P0 | unit | A saved story | remove, then restore | Soft delete: the list and the reading view leave it out, restore brings it back |
| STORY-04 | P0 | unit | First run | seed | Four stories with sample people, one made from two sample memories, no media, differing from empty, every id real |
| STORY-05 | P0 | unit | Several stories | search by title, body, place, a person name or a tag | Every word must match, any case. A blank query keeps all |
| STORY-06 | P1 | unit | Stories with tags | filter by one tag, read tags in use | The tag matches in any case. Tags in use are most used first |
| STORY-07 | P1 | unit | Stories on several dates | sort | Newest by when it happened, then newest saved. No date goes by the day it was saved |
| STORY-08 | P0 | unit | Each kind of date | whenText | `22 Nov 2025`, `Nov 2025`, `2019`, `Dec 2024 to Jan 2025`, a free stretch with both days, and nothing for no date |
| STORY-09 | P1 | unit | Long text | excerpt | Cut after a whole word with an ellipsis, on one line. Short text is kept |
| STORY-10 | P0 | unit | A story | shareText | Title, blank line, when and place (and who), blank line, body, blank line, `Saved in Betterish` |
| STORY-11 | P2 | unit | A tag | card colour | The same tag always gets the same colour, and no tag has none |
| STORY-12 | P1 | unit | A story with people and media | card bottom line | `with Asha, Kabir · 3 photos · 1 video`, parts that are missing leave out |
| STORY-13 | P0 | unit | Two or more memories picked | fromMemories | Body is their texts oldest first with blank lines, people are the union, the dates run first to last |
| STORY-14 | P0 | unit | Memories with photos and a video | fromMemories | The story holds the same refs, not copies, and a file two memories share comes once |
| STORY-15 | P0 | unit | A story lets go of media | deletableMedia | A file a memory or another story still uses is kept. Only a file nobody else uses is deleted |
| STORY-20 | P0 | screen | No stories | open Stories | Says to write the first one, Write a story and From memories open StoryEdit |
| STORY-21 | P0 | screen | The sample stories | open Stories | Cards show tag and when, title, excerpt and who, newest first, with the count in the header |
| STORY-22 | P0 | screen | The sample stories | tap a card | Opens Story with its id |
| STORY-23 | P0 | screen | The sample stories | type in search | Narrows by title, body, place, a person and a tag. No match says so |
| STORY-24 | P1 | screen | The sample stories | press a tag chip, then All | Only that tag shows, then all again |
| STORY-25 | P1 | screen | Opened for one person | open, then Show all | Only their stories show, then all of them |
| STORY-30 | P0 | screen | A story | open Story | Shows the title, when and place, people and the body |
| STORY-31 | P0 | screen | A story made from two memories | open Story, press a memory chip | `Made from 2 memories` and the chip opens that memory |
| STORY-32 | P1 | screen | A story with journal days | open Story, press a day | Days with a journal page show and open Journal on that day |
| STORY-33 | P0 | screen | A story | Share, then Share as text | The system share gets the share text |
| STORY-34 | P0 | screen | One person in the story has a phone | Share, then Send to | Only people with a phone get a button, and WhatsApp opens with the share text |
| STORY-35 | P1 | screen | A story with photos and a video | Share, then Share the cover photo | Shares the cover photo, or the first photo. The button is hidden when sharing is unavailable or there is no photo |
| STORY-36 | P1 | screen | A story, then a missing id | press Edit, open a bad id | Edit opens StoryEdit with the id. A bad id says it is gone with Back |
| STORY-40 | P0 | screen | An empty form | press Save | Asks for a title and for the story inline and saves nothing |
| STORY-41 | P0 | screen | An empty form and a picker that returns a photo and a video | fill the form, add a tag, add media, Save | The story is saved with its title, body, day, people, tags and both files, the toast shows and the story opens |
| STORY-42 | P1 | screen | Two photos picked | open the Cover row and choose Photo 2 | Cover shows only with photos and the choice is saved |
| STORY-43 | P0 | screen | A saved story | edit, Save, then Delete and confirm | The change is saved. Delete asks first, then removes it with Undo |
| STORY-44 | P1 | screen | A missing id | open StoryEdit | Says it is gone with Back |
| STORY-45 | P1 | screen | The form | go back clean, then with changes | A clean form leaves. A changed one asks Discard this story? first |
| STORY-46 | P0 | screen | From memories | pick two memories and Use these memories | Search narrows the picker. The body, people, dates and media come from them, the title is empty and nothing is copied |
| STORY-47 | P0 | screen | A story whose photo a memory also holds | remove both photos and Save | The shared file stays, the one nobody else uses is deleted |
| STORY-48 | P1 | screen | A story and a journal page | use Linked memories and Linked journal days | Picked memories and days are saved on the story |
| STORY-50 | P1 | screen | Stories with Kabir | open Kabir, then a person with none | Lists up to three titles and See all opens Stories for him. No stories hides the section |
| STORY-51 | P1 | screen | A story from this day last year | open Today | A small card names it and Open goes to the story |
| STORY-52 | P2 | screen | A story from today | open Today | No card |
| STORY-60 | P1 | screen | The sample | open Brain | The Stories row opens Stories. Discover and Quick add list it |
| STORY-61 | P0 | screen | A deleted story and a memory share a photo | remove the photo from the memory and Save | The file is kept, because a deleted record can still be restored |
| MEM-41 | P1 | screen | The memory form | go back clean, then with changes | A clean form leaves. A changed one asks Discard this memory? first |
| TALK-20 | P0 | screen | Asha's page | press We spoke, then Undo call in the sheet | The logged call is removed, the sheet closes and Call removed. shows |
| SCRUB-10 | P1 | unit | A seek bar with no length or a NaN | use the step actions, read the value | No seek happens and the value max is never NaN |
| SCRUB-11 | P2 | unit | A time that is NaN or infinite | clockText and spokenClock | Both read as zero |
| MEDIA-16 | P0 | screen | A photo whose file is not loaded yet (web) | render a tile, a story card cover or the Today picture | A neutral tile shows until mediaExists resolves true, then the picture |
| MEM-39 | P1 | screen | A picker that returns a video | add it in a memory and Save | The memory keeps the video |
