export default {
  page: { viewport: { width: 800, height: 450 } },
  cfg: { quality: 0 },
  run: async (p, shot) => {
    for (let i = 0; i < 4; i++) {
      await p.waitForTimeout(500);
      console.log(
        await p.evaluate(() =>
          [
            document.activeElement.tagName,
            document.activeElement.className,
            document.hasFocus(),
            app.game.state,
            !!document.querySelector('.go'),
          ].join('|'),
        ),
      );
    }
    await p.keyboard.press('Tab');
    console.log(await p.evaluate(() => document.activeElement.textContent.slice(0, 30)));
    await p.evaluate(() => document.querySelector('.go').focus());
    console.log(await p.evaluate(() => document.activeElement.className));
    await p.keyboard.press('Enter');
    await p.waitForTimeout(3000);
    console.log(await p.evaluate(() => app.game.state + '|' + document.activeElement.tagName));
  },
};
