import { z } from "zod";
import { channelIds, findChannel, recipeIds } from "./catalog";

export const channelSetupSchema = z
  .strictObject({
    channelId: z.enum(channelIds),
    profileUrl: z.string().trim().max(500),
    completedSteps: z.array(z.string().max(30)).max(8),
    notes: z.string().trim().max(2000),
  })
  .superRefine((setup, context) => {
    const channel = findChannel(setup.channelId)!;
    if (
      new Set(setup.completedSteps).size !== setup.completedSteps.length ||
      setup.completedSteps.some((id) => !channel.steps.some((step) => step.id === id))
    ) {
      context.addIssue({
        code: "custom",
        path: ["completedSteps"],
        message: "Choose valid setup steps for this channel.",
      });
    }
    if (!setup.profileUrl) return;
    try {
      const url = new URL(setup.profileUrl);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.port ||
        url.search ||
        url.hash ||
        !channel.hosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
      )
        throw new Error();
    } catch {
      context.addIssue({
        code: "custom",
        path: ["profileUrl"],
        message:
          "Use an HTTPS link on this platform, without query parameters, passwords or tokens.",
      });
    }
  });
export const saveChannelSchema = z.strictObject({
  revision: z.number().int().nonnegative(),
  account: z.string().trim().max(200),
  setup: channelSetupSchema,
});
export const prepareChannelSchema = z.strictObject({
  channelId: z.enum(channelIds),
  recipeId: z.enum(recipeIds),
});
export type ChannelSetup = z.infer<typeof channelSetupSchema>;
export type SaveChannelInput = z.infer<typeof saveChannelSchema>;
