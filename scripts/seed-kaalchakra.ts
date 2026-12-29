import { and, eq, ilike, or } from "drizzle-orm";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../lib/db/schema";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error("DATABASE_URL is not set in environment");
}

const sql = neon(DATABASE_URL);
const db = drizzle({ client: sql, schema });

const IMAGES = {
  cover:
    "https://images.openai.com/static-rsc-4/qiYj0ZRZrexdaA3DjAb_EpLAt2hmjFAiczZ6_hDDTzd9tZjsvY3qsxcerzoVGMqJDdeQiWx6aooAkRmKMlCDID44_O-TN68QEpONbyZRwh794--T0JVS_rt99SaYxxE7qmQvB2_1pBRVx5YCULQU3R8OCQIEiDShEt9DzU-LDXI?purpose=inline",
  rudra:
    "https://images.openai.com/static-rsc-4/Zy1__HezhkNNCRrPLEYqJrAg7noBcqsX_CofYpEkR-0xtEVOFVMgDDLbC5SqITyZqOLSbOIyxvUVjREdR4LPSxgwmHM4-2QCeJkq3fMULXAnVQ3ZqUkBdUdGiF2fbbdnap1079sOF-0tneDh-KlUWW7xEKrxZ2Clk-rMKZHawiI?purpose=inline",
  arjun:
    "https://images.openai.com/static-rsc-4/0otyldcBMdkR1Z6lEo4Irz0XX_5z-loTUNzKM7D_H0mQb_Ott61EuzSpcggABya5fOwPs7Vi5KvOBQpMJbF_aSqQ5Tlg9iHBq5ybrAGuiMUkTw-L2KaDsljgfcNpx2kim_eLlqd8P5xPul81q32QRGmpx6LM2GJtKrinLqIZ0jk?purpose=inline",
  aditya:
    "https://images.openai.com/static-rsc-4/cYpm_bGo9luCGrVJarZGvKeMLhdGxZ_l_7OMiCfmJHycK0cACpBJcgw9oVljkqXruWWfRX8WrWNLrboTFk-v8dvQ1pfVl9Gpuw7_7FuZ4b52vTM8htUDu5-WZ9zU4mculugkDDEkh057bHNJlXoA9sU9apopCRc_zaO1CnSB1d8?purpose=inline",
  ananya:
    "https://images.openai.com/static-rsc-4/c9TQBi1J7DjKhtCZHF2_PgEUkyOKzOyVX86KFOMuCqNAOBzQ89lA9ZsH_AVBFTRsWzjV49TMkNLQsTfFYLB-LteiE3xHEZwrhb5qBCC-gjycTYWAhsdOp83FN7V6ljM3E5RuJgtAVcwnSZ9PyPDLxHgI34UGWV5s-DORvSYIfAE?purpose=inline",
  tara:
    "https://images.openai.com/static-rsc-4/F-UulBSGwIMm08uDLWDp5xSbVm9qnkEMocyK2viHMCDyQ3tP3hAF2PdpDolkKQfgCcHCxeq3G8jT6Lp0d62OzaitQa4SlKZY4KgkjtyWqzeOErel25Ge3dPEXjKIWobm1h0bOgCs4rtQKx4VpHX696xURSPO_Y43rtGLMLo-gm6mc_RlJFo928-2Gtaw-uth?purpose=inline",
  vishwas:
    "https://images.openai.com/static-rsc-4/Yx93vm-HXGHGzsGn_iZWUH7uGenDw1YeraonXVjwzsHug8nqwihFpWtiSKoDAR7Ddq2xH4I1lYYDBHSXRjxu8WcZTb1CwXoTj3TZHCYfWrGMjQkRabLsiUeprNFhEEEIjgT4JBF_O14moVGjkHgudX64ktplpMVzjH1Kjyl3EdE?purpose=inline",
  savita:
    "https://images.openai.com/static-rsc-4/djDNFOsudOF4onC800c8tQDSFCM_FogwR_z02-GDA6GCSoFSgaZQQc8P4SniE3XQLguva2uayaHiCkFs1DdRmwy0eZRcgLRhRWujB4XvPobFeUae-md5mBlPPYPbLdyaTeclOJ5P3Tf3ZmmCgTi3hO8Ol6JZvsQIUO9R8itJwQ4?purpose=inline",
  mahesh:
    "https://images.openai.com/static-rsc-4/Hjrc7P79wMn_cZIGOBosy6NPAe_R-AEccRa9ICbr16iWimay8KXreOvF1GahD9yNrxMDZhFWdTbU08cw8tGcau9zTDpQ1XqFEpH6NU4tZicQxU5zv0RWWVrh_wHj7asu7EeuLUFv58HYJI32VBTp1MI1IKlK9SosiEuG--fi3V8?purpose=inline",
  vikram:
    "https://images.openai.com/static-rsc-4/1MRAh10g67shPCJT1jGO6A1HJq2NMSq6m6AWlrRUDSIidWcukew2vKXZHMgRbLSOL4IdsMjRCwCFvQQHIVcVXPbnyGFwHKxfHjBzHsXzd9XttwSL1BVdkystea_fIgJfvEjq5YzFah2g4HS_bULJQZv7CB13pglQ90ORzvHz5UA?purpose=inline",
  pratap:
    "https://images.openai.com/static-rsc-4/ABmUb850Zd7D9ou0wsj0GJiQRWZCyjeMqAdzGAOUm2yD9L-s7RQemGQSVB9D46c_fnU7lgD705KL3aZPj09-5m93En1Yj9bs-ugNGEvUjs7bY8Miq1RgZmdpUgHCY1UuhFhD1d1L1oJY1hYxoAnjmvshs3ckwGot633at0GkVQk?purpose=inline",
  raghav:
    "https://images.openai.com/static-rsc-4/EQ9BGdjVvlRl5WXchHi2Zx8IUWm_T-IxurobsKl4loqIeFvgFyZ1jX3Y_b4go8Y6o4bEL4tx5Mykj2ESsmjK_oA0Tvq7GY6Tt4XYD_3QWIK5xaRsh50VaiFOdzZVbvKJOoBY7BIRUS6zo_YgDBqL-zM1GOnKv_bNMztgXsGeKIY?purpose=inline",
  sameer:
    "https://images.openai.com/static-rsc-4/2V-yvGzq1VX86dqISxmnd0ybdB1xrWjDHp4Ocz5ZpqygcD_Ewm5mDz0rnHCxZayi8pjwaqgJSwMBjku5QbDMoM6ubWOnudYEqzTVT49ofk7A8azcIZpsOySZoYECyZJbhcPoTDe3q0uSd-5kodOmew9oTcwQ4xXQJ1oSfPXKToQ?purpose=inline",
  meera:
    "https://images.openai.com/static-rsc-4/WIyK-XXCZQ6rB5gjbEw3z8KmZ5Y9uDxz6-TEg_VMJ1NGxLwPVknKZ_SkuR9vF_fsJZSHqH5SwHBbbnyH5kkuzzEWxgKbQL-SjMh8t6krFmdlzzDuhUYmhxOsnAw1MzcF882VuYQqOl4F2MtmWUs900qzOIw8MCKjfFAofq8Zrjk?purpose=inline",
  kabir:
    "https://images.openai.com/static-rsc-4/VdPW31S98u_99Qlf7ZFVN1KyHsWQypSeAoO70iDgtWUepFQadnc5dMtKUuLMOyUwN5BVdtvA5V_AkSZXFSGp0ZywS2gOLmo6Bkc81asVToyyoqA-PdwQxHhmosyJmVjQ-to26xL_Fop43jR-puDWqNCUvNcFrIG0hVjcmgIy1lg?purpose=inline",
  aditi:
    "https://images.openai.com/static-rsc-4/w83xdBgwyDZCsGrmjUDSGXUGPjfU-NuX7db1HwCBfyjOLCIkLqKcOAZWn0aICLSc38TFAGPPMJBEwGj1DnmiWYwao8p-5sKDHKFAVNhhWdn5WEALQe4PzoQuq3pQNU5YZ_t7DKUHVfuu4mY0uW2Llpxp8hl_PcmP3RbLsJtcmHQ?purpose=inline",
  rohan:
    "https://images.openai.com/static-rsc-4/AIaNUEAN5kp5QiVGPpNV27P0Mq0lb-t0HntcPBda2JxC9Bwk17yyU-PlDRrFamjf8SqsN-FyKuwl41lIRk7aEprXOgvp2kxPwo52BhE2imtD7K4xCXB7Yle0dUP3q-tioljf3kmRPE3rmM8AeCcqbfyAq8mU8yrhmsczgvO-mOM?purpose=inline",
  sage:
    "https://images.openai.com/static-rsc-4/XtGR3efRFjiqilPZs2sH5DzKFqHEGhTBRaaXbnzU01EELYh2vtYpE0pbpo57Goz3kmEC7dCwLN_Mobd1aHHlfc4cl9Whl4DRYckboZEZfJAb80QqInLTSK-ypLqlNmNez24Sv2quiCz_tbnVknFm3HyiIhUY_iqvinBvkmzj_wI?purpose=inline",
  markOfKaal:
    "https://images.openai.com/static-rsc-4/qV3upRVcftQO4vhU1w5NaxItVDwOFTu_sEniI7cTKUGSuLebdKmkVbqOEKAYBEL3NFKtkeL1EaD_Q4SiJcpRvVPILr1uGpvAZ1kSMOHnKHJKHWsEqdOHuNhXZZ1cZzAxyOUYSUzr-JmyUSXVoZYPc7DJ7WUO_9FKtfBkDllHe0M?purpose=inline",
  tattoos:
    "https://images.openai.com/static-rsc-4/bGqdbzoPZuIOyiVzSbSvD8tbfFMkaOeoLyBCiWRyodgBJuC4q2VQjSijvbGd9Oyeq9LZ_Gh3c9MkUQc5taTUuKyr45TnrMt1KUdF2ATlI-Om4f4v5OoItD5NcyKSwlbcvTVWEjdCXuEPYrkE2xmxrP5WBc3BNWXQAzmLnuT8iIY?purpose=inline",
  protest:
    "https://images.openai.com/static-rsc-4/0VU5_vdFaQapj4xH76Yv1A8HeeQ0RKBgACEeRMB6ZM7FDJJPbZsWTsFvfPSn7zQV_FJCvqHspA3Jqo1fxu8_Wr3Mq1cdP8nHI1YQr9sEzyVLH6JLVOyVyR2xcy471FAyIXqDMfBkQbuIFR77pjlFv7d9EWnwUuV5aPQJcMUpQuY?purpose=inline",
  climaxMarks:
    "https://images.openai.com/static-rsc-4/8Hq5KhYcRWD6sHkTEBJgYyuy9PGXcUeYiINCmk9ReH3vgixp507sewPzUCDQDbJC_p_pQpekiRHAZ7teDl7IqZhFefv6yJHobLUBptJqbwMPBjrQu9wPC5Bg_90o1ZV7vBnlDmge2D0O1oUR2RW_CBQedcl-e8bjptJM5vqVrKM?purpose=inline",
};

function doc(
  blocks: Array<{
    type:
      | "sceneHeading"
      | "action"
      | "character"
      | "parenthetical"
      | "dialogue"
      | "transition";
    text: string;
  }>,
) {
  return {
    type: "doc",
    content: blocks.map((b) => ({
      type: b.type,
      content: [{ type: "text", text: b.text }],
    })),
  };
}

async function main() {
  // 1. Locate kshitij vijay pawar strictly in profiles
  const matchedProfiles = await db
    .select()
    .from(schema.profiles)
    .where(
      or(
        ilike(schema.profiles.displayName, "%kshitij%"),
        ilike(schema.profiles.email, "%kshitij%"),
      ),
    )
    .limit(1);

  const owner = matchedProfiles[0];
  if (!owner) {
    throw new Error(
      'User "kshitij vijay pawar" was not found in profiles table. Aborting seed.',
    );
  }

  console.log(`Found owner: ${owner.displayName} (${owner.email}, id=${owner.id})`);

  // Idempotency check
  const existing = await db
    .select()
    .from(schema.projects)
    .where(
      and(
        eq(schema.projects.ownerId, owner.id),
        eq(schema.projects.title, "KAALCHAKRA (कालचक्र)"),
      ),
    )
    .limit(1);

  if (existing[0]) {
    console.log(
      `Project "KAALCHAKRA (कालचक्र)" already exists for ${owner.displayName} (id=${existing[0].id}). Skipping duplicate seed.`,
    );
    return;
  }

  // 2. Create Project
  const [project] = await db
    .insert(schema.projects)
    .values({
      ownerId: owner.id,
      title: "KAALCHAKRA (कालचक्र)",
      logline:
        "Time can be reversed. Death cannot be forgotten. After a corrupt political network murders his family, Rudra Deshmukh gains the cursed power to rewind 50 minutes—forcing an IAS officer and his farmer-genius brother into an impossible hunt as a Gen-Z revolution ignites across Maharashtra.",
      genre: "Supernatural Crime Thriller / Political Thriller",
      format: "feature",
      status: "active",
      coverImageUrl: IMAGES.cover,
    })
    .returning();

  if (!project) throw new Error("Failed to insert KAALCHAKRA project");
  console.log(`Created project: ${project.title} (${project.id})`);

  // 3. Create Script + 5 Acts + Sequences + Key Scenes
  const [script] = await db
    .insert(schema.scripts)
    .values({
      projectId: project.id,
      title: "KAALCHAKRA (कालचक्र)",
      subtitle: "Time can be reversed. Death cannot be forgotten.",
      writtenBy: owner.displayName,
      contactInfo: owner.email,
      draftNumber: 1,
    })
    .returning();

  if (!script) throw new Error("Failed to create script");

  const actDefs = [
    {
      title: "ACT 1 — THE BEGINNING OF REVENGE (0–35 MIN)",
      sequenceTitle: "The Impossible Murder & The Himalayas",
      scenes: [
        {
          sceneNumber: "1",
          heading: "INT. LUXURY APARTMENT - MUMBAI - NIGHT",
          synopsis:
            "A businessman is found murdered inside a locked apartment. CCTV proves the prime suspect was at a crowded restaurant at the exact time of death.",
          blocks: doc([
            { type: "sceneHeading", text: "INT. LUXURY APARTMENT - MUMBAI - NIGHT" },
            {
              type: "action",
              text: "Rain streaks down floor-to-ceiling glass. Police tape cuts across Italian marble. A businessman lies dead—no forced entry, no weapon, no fingerprints.",
            },
            { type: "character", text: "ACP MEERA KULKARNI" },
            {
              type: "dialogue",
              text: "Three witnesses. Live restaurant CCTV. Timestamp verified. The prime suspect was twelve kilometers away when the victim died.",
            },
            { type: "character", text: "ARJUN DESHMUKH" },
            {
              type: "dialogue",
              text: "If the footage isn't doctored, then we're looking at the wrong question. Send the raw feed to my brother.",
            },
          ]),
        },
        {
          sceneNumber: "2",
          heading: "INT. ANCIENT TEMPLE - HIMALAYAS - NIGHT",
          synopsis:
            "Five years after his family's murder, Rudra meets the Himalayan Sage and receives the Mark of Kaal—the cursed power to rewind 50 minutes.",
          blocks: doc([
            { type: "sceneHeading", text: "INT. ANCIENT TEMPLE - HIMALAYAS - NIGHT" },
            {
              type: "action",
              text: "Snow howls outside stone pillars. RUDRA DESHMUKH (38), gaunt and hollow-eyed, kneels before THE HIMALAYAN SAGE.",
            },
            { type: "character", text: "THE HIMALAYAN SAGE" },
            {
              type: "dialogue",
              text: "Time is a debt, Rudra. Break bone, spill blood, and Kaal will give you fifty minutes. Never more. And every jump burns away what remains of your life.",
            },
            {
              type: "action",
              text: "Ancient dark ink spreads across both of Rudra's hands—glowing crimson for a heartbeat before settling into his skin.",
            },
          ]),
        },
      ],
    },
    {
      title: "ACT 2 — THE IMPOSSIBLE KILLER (35–75 MIN)",
      sequenceTitle: "The Cinema Hall Alibi & Gen-Z Awakening",
      scenes: [
        {
          sceneNumber: "3",
          heading: "INT. CINEMA HALL - CORRIDOR - NIGHT",
          synopsis:
            "Rudra commits a murder during the interval, returns to the cinema at 8:50 PM, breaks his fingers, and rewinds to 8:00 PM—creating two Rudras in the same timeline.",
          blocks: doc([
            { type: "sceneHeading", text: "INT. CINEMA HALL - CORRIDOR - NIGHT" },
            {
              type: "action",
              text: "8:50 PM. Rudra slips into a darkened service corridor. He grips his own index finger—CRACK. Blood wells and vanishes into the glowing red tattoos.",
            },
            {
              type: "action",
              text: "The air warps violently. Sound reverses. 8:00 PM—Rudra stands outside the auditorium doors, watching his earlier self walk in to buy popcorn.",
            },
            { type: "transition", text: "SMASH CUT TO:" },
          ]),
        },
        {
          sceneNumber: "4",
          heading: "EXT. UNIVERSITY CAMPUS - DAY",
          synopsis:
            "Kabir, Aditi, and Rohan verify Ananya's leaked evidence on education corruption and ignite the Gen-Z movement across Maharashtra.",
          blocks: doc([
            { type: "sceneHeading", text: "EXT. UNIVERSITY CAMPUS - DAY" },
            {
              type: "action",
              text: "Hundreds of students crowd the quad, phones raised. KABIR SHAIKH (22) holds up printed copies of Ananya's leaked financial dossiers.",
            },
            { type: "character", text: "KABIR SHAIKH" },
            {
              type: "dialogue",
              text: "They told us our degrees were worthless. Now we have the receipts showing who sold our futures!",
            },
          ]),
        },
      ],
    },
    {
      title: "ACT 3 — THE MAN IN TWO PLACES (75–105 MIN)",
      sequenceTitle: "Aditya's Impossible Discovery",
      scenes: [
        {
          sceneNumber: "5",
          heading: "INT. ADITYA'S FARMHOUSE WORKSHOP - NIGHT",
          synopsis:
            "Aditya syncs multi-angle CCTV feeds and discovers two physical versions of Rudra existing simultaneously.",
          blocks: doc([
            { type: "sceneHeading", text: "INT. ADITYA'S FARMHOUSE WORKSHOP - NIGHT" },
            {
              type: "action",
              text: "Custom-built monitors hum beside tractor parts. ADITYA DESHMUKH (34) freezes two time-synced frames side by side. Both show Rudra—two kilometers apart, at the exact same second.",
            },
            { type: "character", text: "ADITYA DESHMUKH" },
            {
              type: "dialogue",
              text: "भाऊ, हा माणूस फक्त पळत नाहीये. काहीतरी वेगळंच घडतंय.",
            },
            { type: "parenthetical", text: "(beat, pointing at the timestamp)" },
            {
              type: "dialogue",
              text: "He's not simply escaping. There are two of him in the same fifty minutes.",
            },
          ]),
        },
      ],
    },
    {
      title: "ACT 4 — THE COLLISION (105–135 MIN)",
      sequenceTitle: "The Collapse of Mahesh Patil's Empire",
      scenes: [
        {
          sceneNumber: "6",
          heading: "EXT. PUBLIC RALLY GROUND - NIGHT",
          synopsis:
            "Amid a massive student protest, Mahesh Patil's network fractures as Rudra closes in on the MLA.",
          blocks: doc([
            { type: "sceneHeading", text: "EXT. PUBLIC RALLY GROUND - NIGHT" },
            {
              type: "action",
              text: "Floodlights cut through chaos. Thousands of students chant outside the barricades. On stage, MLA MAHESH PATIL (55) sweats under the cameras as RAGHAV MORE slips away into the crowd.",
            },
            { type: "character", text: "MAHESH PATIL" },
            {
              type: "dialogue",
              text: "Shut down the broadcast! Call Pratap Rao—now!",
            },
          ]),
        },
      ],
    },
    {
      title: "ACT 5 — THE FINAL 50 MINUTES (135–150 MIN)",
      sequenceTitle: "The Confession & Ananya's Memorial",
      scenes: [
        {
          sceneNumber: "7",
          heading: "INT. INTERROGATION ROOM - NIGHT",
          synopsis:
            "Captured with his hands blackened like burnt ash, Rudra confesses and asks Arjun to release Ananya's original investigation.",
          blocks: doc([
            { type: "sceneHeading", text: "INT. INTERROGATION ROOM - NIGHT" },
            {
              type: "action",
              text: "Rudra sits calmly in handcuffs. Both hands are blackened like burnt charcoal up to the wrists. Arjun slides a worn photograph of Ananya and Tara across the steel table.",
            },
            { type: "character", text: "ARJUN DESHMUKH" },
            { type: "dialogue", text: "तुम्ही हे सगळं का केलं?" },
            { type: "character", text: "RUDRA DESHMUKH" },
            { type: "parenthetical", text: "(eyes on Tara's smile)" },
            {
              type: "dialogue",
              text: "माझ्याकडे सगळं होतं. फक्त त्यांना वाचवता आलं नाही.",
            },
            {
              type: "action",
              text: "Rudra's breathing falters. He leans forward one last time.",
            },
            { type: "character", text: "RUDRA DESHMUKH" },
            { type: "dialogue", text: "लोकांना सांग... ती हरली नव्हती." },
          ]),
        },
        {
          sceneNumber: "8",
          heading: "EXT. UNIVERSITY CAMPUS - MORNING",
          synopsis:
            "Months later, Ananya's investigation is public. Students gather at her memorial as Arjun and Aditya look on.",
          blocks: doc([
            { type: "sceneHeading", text: "EXT. UNIVERSITY CAMPUS - MORNING" },
            {
              type: "action",
              text: "Soft morning light over the campus memorial bearing Ananya Deshmukh's name. ADITI JOSHI places white flowers at its base. Arjun and Aditya stand quietly among the students.",
            },
            { type: "transition", text: "CUT TO BLACK." },
          ]),
        },
      ],
    },
  ];

  const createdSceneMap = new Map<string, string>();
  let globalOrder = 0;

  for (let aIdx = 0; aIdx < actDefs.length; aIdx += 1) {
    const actDef = actDefs[aIdx]!;
    const [act] = await db
      .insert(schema.acts)
      .values({
        scriptId: script.id,
        title: actDef.title,
        orderIndex: aIdx,
      })
      .returning();

    if (!act) continue;

    const [seq] = await db
      .insert(schema.sequences)
      .values({
        actId: act.id,
        title: actDef.sequenceTitle,
        orderIndex: 0,
      })
      .returning();

    if (!seq) continue;

    for (const sc of actDef.scenes) {
      const [insertedScene] = await db
        .insert(schema.scenes)
        .values({
          scriptId: script.id,
          actId: act.id,
          sequenceId: seq.id,
          orderIndex: globalOrder++,
          sceneNumber: sc.sceneNumber,
          heading: sc.heading,
          synopsis: sc.synopsis,
          screenplayBlocks: sc.blocks,
          version: 1,
        })
        .returning();

      if (insertedScene) {
        createdSceneMap.set(sc.sceneNumber, insertedScene.id);
      }
    }
  }

  // 4. Seed all 17 Characters + Portrait Assets
  const characterDefs: Array<{
    name: string;
    role: "protagonist" | "antagonist" | "supporting" | "minor";
    age: string;
    logline: string;
    bio: string;
    arc: string;
    traits: string[];
    image: string;
  }> = [
    {
      name: "Rudra Deshmukh",
      role: "antagonist",
      age: "38",
      logline: "Former software engineer turned supernatural vigilante with the Mark of Kaal.",
      bio: "Intelligent, patient, emotionally broken, calculating and determined. Survives the murder of his family and gains the cursed ability to rewind 50 minutes.",
      arc: "A loving family man consumed by revenge who must ultimately confront that he is also destroying himself.",
      traits: ["Calculating", "Patient", "Emotionally Broken", "Determined"],
      image: IMAGES.rudra,
    },
    {
      name: "Arjun Deshmukh",
      role: "protagonist",
      age: "29",
      logline: "Disciplined IAS officer leading the investigation into the impossible murders.",
      bio: "Disciplined, honest, logical and ambitious IAS officer caught between the law and systemic political corruption.",
      arc: "Begins believing every crime can be solved through the legal system; forced to question what justice truly means.",
      traits: ["Disciplined", "Honest", "Logical", "Ambitious"],
      image: IMAGES.arjun,
    },
    {
      name: "Aditya Deshmukh",
      role: "protagonist",
      age: "34",
      logline: "Village farmer and self-taught technical genius who cracks the 50-minute alibi.",
      bio: "Arjun's elder brother. Lives peacefully on farmland while building custom electronic equipment and forensic systems.",
      arc: "Reluctant rural inventor who becomes obsessed with the impossible evidence and is the first to understand Rudra's power.",
      traits: ["Sarcastic", "Practical", "Creative", "Brilliant"],
      image: IMAGES.aditya,
    },
    {
      name: "Ananya Deshmukh",
      role: "supporting",
      age: "34",
      logline: "Fearless investigative journalist whose evidence ignites the Gen-Z movement.",
      bio: "Rudra's wife and the emotional foundation of the story. Uncovered both the drug empire and education corruption.",
      arc: "Her unfinished investigation lives on to topple the empire that silenced her.",
      traits: ["Fearless", "Principled", "Relentless"],
      image: IMAGES.ananya,
    },
    {
      name: "Tara Deshmukh",
      role: "minor",
      age: "8",
      logline: "Rudra and Ananya's daughter—the symbol of everything Rudra lost.",
      bio: "Her drawings, voice recordings, and memories haunt Rudra throughout the film.",
      arc: "Emotional anchor reminding Rudra of his lost humanity.",
      traits: ["Innocent", "Warm"],
      image: IMAGES.tara,
    },
    {
      name: "Vishwas Deshmukh",
      role: "minor",
      age: "65",
      logline: "Rudra's father, a retired schoolteacher.",
      bio: "A principled educator who believed education is the foundation of society.",
      arc: "His ideals echo through the student revolution.",
      traits: ["Principled", "Wise"],
      image: IMAGES.vishwas,
    },
    {
      name: "Savita Deshmukh",
      role: "minor",
      age: "60",
      logline: "Rudra's mother, representing the warmth of his former life.",
      bio: "Loving homemaker murdered alongside Ananya, Tara, and Vishwas.",
      arc: "Symbol of the normal life Rudra can never rewind back to.",
      traits: ["Warm", "Caring"],
      image: IMAGES.savita,
    },
    {
      name: "Mahesh Patil",
      role: "antagonist",
      age: "55",
      logline: "Powerful Maharashtra MLA secretly running a massive drug & education empire.",
      bio: "Presents himself as a development-oriented social worker while shielding a ruthless criminal syndicate.",
      arc: "Central target of Rudra's revenge whose empire collapses under public and legal collision.",
      traits: ["Charismatic", "Ruthless", "Corrupt"],
      image: IMAGES.mahesh,
    },
    {
      name: "Vikram Sethi",
      role: "antagonist",
      age: "48",
      logline: "Businessman financing and managing the drug manufacturing network.",
      bio: "Well-connected industrialist laundering money through political and educational fronts.",
      arc: "Attempts to protect the financial empire as Rudra dismantles it.",
      traits: ["Shrewd", "Connected"],
      image: IMAGES.vikram,
    },
    {
      name: "Pratap Rao",
      role: "antagonist",
      age: "58",
      logline: "Corrupt Police Commissioner protecting Mahesh Patil.",
      bio: "Suppresses investigations that threaten the MLA, including the original inquiry into Rudra's family.",
      arc: "Cornered as Arjun and Meera expose internal police complicity.",
      traits: ["Authoritarian", "Complicit"],
      image: IMAGES.pratap,
    },
    {
      name: "Raghav More",
      role: "antagonist",
      age: "42",
      logline: "MLA's political secretary managing intimidation and cover-ups.",
      bio: "Handles dirty political operations and tries to track down who is leaking Ananya's files.",
      arc: "Turns against Mahesh Patil in Act 4 to save himself.",
      traits: ["Opportunistic", "Cunning"],
      image: IMAGES.raghav,
    },
    {
      name: "Sameer Qureshi",
      role: "antagonist",
      age: "38",
      logline: "Drug distribution network manager.",
      bio: "Runs the street and regional logistics for the criminal empire.",
      arc: "Key link connecting the drug syndicate to political protection.",
      traits: ["Street-smart", "Dangerous"],
      image: IMAGES.sameer,
    },
    {
      name: "ACP Meera Kulkarni",
      role: "supporting",
      age: "32",
      logline: "Sharp Assistant Commissioner of Police investigating alongside Arjun.",
      bio: "Initially skeptical of Aditya's unconventional theories, gradually becoming a crucial ally.",
      arc: "Chooses truth over corrupt departmental hierarchy.",
      traits: ["Sharp", "Skeptical", "Courageous"],
      image: IMAGES.meera,
    },
    {
      name: "Kabir Shaikh",
      role: "supporting",
      age: "22",
      logline: "Charismatic college student leader and public face of the Gen-Z movement.",
      bio: "Leads statewide student protests against education corruption and recruitment scams.",
      arc: "Grows from campus activist to national voice confronting Mahesh Patil.",
      traits: ["Passionate", "Outspoken", "Charismatic"],
      image: IMAGES.kabir,
    },
    {
      name: "Aditi Joshi",
      role: "supporting",
      age: "21",
      logline: "University researcher who verifies Ananya's leaked evidence.",
      bio: "Meticulously cross-checks financial and recruitment records before the movement goes public.",
      arc: "Carries Ananya's journalistic torch forward.",
      traits: ["Analytical", "Principled"],
      image: IMAGES.aditi,
    },
    {
      name: "Rohan Jadhav",
      role: "supporting",
      age: "23",
      logline: "Engineering student and social media protest coordinator.",
      bio: "Spreads verified dossiers and coordinates student mobilizations across Maharashtra.",
      arc: "Turns scattered anger into an unstoppable civic movement.",
      traits: ["Tech-savvy", "Resourceful"],
      image: IMAGES.rohan,
    },
    {
      name: "The Himalayan Sage",
      role: "supporting",
      age: "Unknown",
      logline: "Mysterious guardian who introduces Rudra to the ancient force of Kaal.",
      bio: "Understands the terrible price of reversing time, revealing only what Rudra is ready to hear.",
      arc: "Catalyst of the supernatural power system.",
      traits: ["Enigmatic", "Ancient"],
      image: IMAGES.sage,
    },
  ];

  const charIdByName = new Map<string, string>();
  for (const c of characterDefs) {
    const [insertedChar] = await db
      .insert(schema.characters)
      .values({
        projectId: project.id,
        name: c.name,
        role: c.role,
        age: c.age,
        logline: c.logline,
        bio: c.bio,
        arc: c.arc,
        traits: c.traits,
      })
      .returning();

    if (insertedChar) {
      charIdByName.set(c.name, insertedChar.id);
      const [portrait] = await db
        .insert(schema.assets)
        .values({
          projectId: project.id,
          entityType: "character",
          entityId: insertedChar.id,
          category: "portrait",
          prompt: `Character portrait reference for ${c.name}`,
          generationStatus: "ready",
          storageKey: c.image,
          mimeType: "image/jpeg",
          approvalStatus: "approved",
        })
        .returning();

      if (portrait) {
        await db
          .update(schema.characters)
          .set({ portraitAssetId: portrait.id })
          .where(eq(schema.characters.id, insertedChar.id));
      }
    }
  }

  // 5. Character Relationships
  const relDefs: Array<{
    a: string;
    b: string;
    type: "ally" | "rival" | "family" | "romantic" | "mentor" | "other";
    desc: string;
  }> = [
    { a: "Arjun Deshmukh", b: "Aditya Deshmukh", type: "family", desc: "IAS officer younger brother and farmer-genius elder brother investigating the impossible murders together." },
    { a: "Rudra Deshmukh", b: "Ananya Deshmukh", type: "romantic", desc: "Husband and wife; Ananya's murder is the emotional core of Rudra's mission." },
    { a: "Rudra Deshmukh", b: "Mahesh Patil", type: "rival", desc: "Rudra's primary target—the political mastermind behind his family's murder." },
    { a: "Arjun Deshmukh", b: "ACP Meera Kulkarni", type: "ally", desc: "Investigative partners uncovering both Rudra's trail and internal police corruption." },
    { a: "Mahesh Patil", b: "Vikram Sethi", type: "ally", desc: "Political protection paired with drug-empire financing." },
    { a: "Mahesh Patil", b: "Pratap Rao", type: "ally", desc: "Police Commissioner shielding the MLA from investigations." },
    { a: "Mahesh Patil", b: "Raghav More", type: "ally", desc: "Political secretary who eventually turns against the MLA to save himself." },
    { a: "Kabir Shaikh", b: "Aditi Joshi", type: "ally", desc: "Core student leaders of the Maharashtra Gen-Z anti-corruption movement." },
    { a: "Rudra Deshmukh", b: "The Himalayan Sage", type: "mentor", desc: "The sage awakens the Mark of Kaal in Rudra and warns him that time is a debt." },
  ];

  for (const r of relDefs) {
    const aId = charIdByName.get(r.a);
    const bId = charIdByName.get(r.b);
    if (aId && bId) {
      await db.insert(schema.characterRelationships).values({
        projectId: project.id,
        characterAId: aId,
        characterBId: bId,
        relationshipType: r.type,
        description: r.desc,
      });
    }
  }

  // 6. Locations & Props
  await db.insert(schema.locations).values([
    { projectId: project.id, name: "LUXURY APARTMENT - MUMBAI", interiorExterior: "INT", timeOfDayDefault: "NIGHT", atmosphereNotes: "Cold marble, rain-streaked glass, locked-room mystery." },
    { projectId: project.id, name: "ANCIENT TEMPLE - HIMALAYAS", interiorExterior: "INT", timeOfDayDefault: "NIGHT", atmosphereNotes: "Flickering oil lamps, snowstorm outside, mythic stillness." },
    { projectId: project.id, name: "CINEMA HALL", interiorExterior: "INT", timeOfDayDefault: "NIGHT", atmosphereNotes: "Projector hum, crowded interval lobby, shadowed service corridor." },
    { projectId: project.id, name: "ADITYA'S FARMHOUSE WORKSHOP", interiorExterior: "INT", timeOfDayDefault: "NIGHT", atmosphereNotes: "Rural farmland contrasting with custom forensic monitors and hardware." },
    { projectId: project.id, name: "UNIVERSITY CAMPUS", interiorExterior: "EXT", timeOfDayDefault: "DAY", atmosphereNotes: "Energetic student rallies, banners, and final quiet memorial." },
    { projectId: project.id, name: "INTERROGATION ROOM", interiorExterior: "INT", timeOfDayDefault: "NIGHT", atmosphereNotes: "Stark overhead tungsten lamp, steel table, emotional reckoning." },
  ]);

  await db.insert(schema.props).values([
    { projectId: project.id, name: "The Mark of Kaal (Hand Tattoos)", significance: "Absorbs blood when Rudra breaks his fingers to rewind 50 minutes; turns his hands black like burnt ash as his lifespan drains.", ownerCharacterId: charIdByName.get("Rudra Deshmukh") ?? null },
    { projectId: project.id, name: "Ananya's Encrypted Evidence Drive", significance: "Contains dual investigations into the drug empire and education corruption; sparks the Gen-Z movement.", ownerCharacterId: charIdByName.get("Ananya Deshmukh") ?? null },
    { projectId: project.id, name: "Tara & Ananya's Photograph", significance: "Rudra's final emotional anchor during his interrogation confession.", ownerCharacterId: charIdByName.get("Rudra Deshmukh") ?? null },
    { projectId: project.id, name: "Aditya's Multi-Feed Forensic Rig", significance: "Custom hardware that proves two physical Rudras existed simultaneously.", ownerCharacterId: charIdByName.get("Aditya Deshmukh") ?? null },
  ]);

  // 7. Timeline Events
  await db.insert(schema.timelineEvents).values([
    { projectId: project.id, title: "Ananya uncovers the Drug & Education Empire", storyDate: "5 Years Ago", orderIndex: 0, description: "Investigative journalist Ananya Deshmukh gathers proof linking MLA Mahesh Patil to drugs and college scams." },
    { projectId: project.id, title: "The Family Tragedy & Cover-up", storyDate: "5 Years Ago", orderIndex: 1, description: "Ananya, Tara, Vishwas, and Savita are murdered. Commissioner Pratap Rao buries the case." },
    { projectId: project.id, title: "Awakening the Mark of Kaal", storyDate: "Himalayas", orderIndex: 2, linkedSceneId: createdSceneMap.get("2") ?? null, description: "Rudra receives the cursed 50-minute rewind tattoos from the Himalayan Sage." },
    { projectId: project.id, title: "The Impossible Locked-Room Murder", storyDate: "Present - Act 1", orderIndex: 3, linkedSceneId: createdSceneMap.get("1") ?? null, description: "First high-profile murder with an airtight CCTV alibi brings Arjun and Aditya into the case." },
    { projectId: project.id, title: "Cinema Hall 50-Minute Rewind & Gen-Z Protests", storyDate: "Present - Act 2", orderIndex: 4, linkedSceneId: createdSceneMap.get("3") ?? null, description: "Rudra executes an impossible interval alibi while Ananya's leaked files spark statewide student protests." },
    { projectId: project.id, title: "Two Rudras on Synced CCTV", storyDate: "Present - Act 3", orderIndex: 5, linkedSceneId: createdSceneMap.get("5") ?? null, description: "Aditya proves two physical versions of Rudra overlapped in the same 50-minute window." },
    { projectId: project.id, title: "Collapse of Mahesh Patil's Empire", storyDate: "Present - Act 4", orderIndex: 6, linkedSceneId: createdSceneMap.get("6") ?? null, description: "Amid massive student rallies, the syndicate fractures and Mahesh Patil is targeted." },
    { projectId: project.id, title: "Rudra's Confession & Ananya's Memorial", storyDate: "Present - Act 5", orderIndex: 7, linkedSceneId: createdSceneMap.get("7") ?? null, description: "Rudra surrenders, exposes the full conspiracy, and dies as Ananya's truth goes public." },
  ]);

  // 8. Approved Canonical AI Memories
  await db.insert(schema.memoryEntries).values([
    { projectId: project.id, userId: owner.id, memoryType: "canonical", status: "approved", confidence: 1.0, content: "The Mark of Kaal allows Rudra Deshmukh to travel exactly 50 minutes backwards in time by breaking his own fingers so his blood is absorbed by the glowing red tattoos on both hands." },
    { projectId: project.id, userId: owner.id, memoryType: "canonical", status: "approved", confidence: 1.0, content: "Every 50-minute rewind creates a second physical Rudra at the destination; the earlier Rudra continues normally while the returning Rudra remembers the erased 50 minutes." },
    { projectId: project.id, userId: owner.id, memoryType: "canonical", status: "approved", confidence: 1.0, content: "The cost of Kaal is irreversible: Rudra's fingertips and hands progressively turn black like burnt charcoal, visibly draining his remaining lifespan." },
    { projectId: project.id, userId: owner.id, memoryType: "canonical", status: "approved", confidence: 1.0, content: "Ananya Deshmukh's investigation contains two linked dossiers: MLA Mahesh Patil's drug empire and systemic education/recruitment corruption across Maharashtra." },
    { projectId: project.id, userId: owner.id, memoryType: "decision", status: "approved", confidence: 1.0, content: "Aditya Deshmukh is the first person to deduce the supernatural 50-minute rewind mechanism; Arjun Deshmukh is forced to make the final moral and legal decision about Rudra." },
  ]);

  // 9. Moodboard & Visual Concept Assets
  await db.insert(schema.assets).values([
    { projectId: project.id, entityType: "moodboard", category: "concept_art", prompt: "KAALCHAKRA key visual poster & thriller tone", generationStatus: "ready", storageKey: IMAGES.cover, mimeType: "image/jpeg", approvalStatus: "approved" },
    { projectId: project.id, entityType: "moodboard", category: "supernatural", prompt: "The Mark of Kaal — glowing red supernatural runes on hands", generationStatus: "ready", storageKey: IMAGES.markOfKaal, mimeType: "image/jpeg", approvalStatus: "approved" },
    { projectId: project.id, entityType: "moodboard", category: "supernatural", prompt: "Blackwork hand tattoos spreading like burnt ash", generationStatus: "ready", storageKey: IMAGES.tattoos, mimeType: "image/jpeg", approvalStatus: "approved" },
    { projectId: project.id, entityType: "scene", entityId: createdSceneMap.get("6") ?? null, category: "concept_art", prompt: "Gen-Z student protest collision with political rally", generationStatus: "ready", storageKey: IMAGES.protest, mimeType: "image/jpeg", approvalStatus: "approved" },
    { projectId: project.id, entityType: "scene", entityId: createdSceneMap.get("7") ?? null, category: "concept_art", prompt: "Final 50 minutes — red glowing marks fading to ash", generationStatus: "ready", storageKey: IMAGES.climaxMarks, mimeType: "image/jpeg", approvalStatus: "approved" },
  ]);

  console.log(
    `Successfully seeded KAALCHAKRA (कालचक्र) for ${owner.displayName}: 1 script, 5 acts, 8 scenes, 17 characters, 9 relationships, 6 locations, 4 props, 8 timeline beats, 5 canonical memories, and 22 visual assets.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
