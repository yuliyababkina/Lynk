import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, waitFor } from "storybook/test";
import { RevokeAccessDialog } from "./revoke-access-dialog";

const meta = {
  title: "Custom/Revoke Access Dialog",
  component: RevokeAccessDialog,
  tags: ["ai-generated"],
  args: {
    open: true,
    onOpenChange: fn(),
    supplierName: "Steinbach Bau GmbH",
    onConfirm: fn(),
  },
} satisfies Meta<typeof RevokeAccessDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Confirming revokes; the dialog renders in a portal, so it is found on the page body. */
export const Open: Story = {
  play: async ({ userEvent, args }) => {
    const confirm = await screen.findByRole("button", { name: /revoke supplier access/i });
    // While the dialog opens, Radix leaves pointer-events: none on the page; wait it out.
    await waitFor(() => expect(getComputedStyle(confirm).pointerEvents).not.toBe("none"));
    await userEvent.click(confirm);
    await expect(args.onConfirm).toHaveBeenCalled();
  },
};
