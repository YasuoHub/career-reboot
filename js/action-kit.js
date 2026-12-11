/* 同一份行动材料用于免费预览、付费交付和文本导出。经历仅在本机处理。 */
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function build(result) {
    const input = result.action;
    const route = result.routes.find(r => r.job.id === input.jobId);
    const job = route.job;
    const skills = window.RB_DATA.SKILLS;
    const gaps = job.gapSkills.map(id => skills.find(s => s.id === id).label);
    const resume = `在${input.role}期间，我承担了以下工作：${input.task}\n具体做法：${input.method}\n${input.outcome ? `实际结果或可核验产出：${input.outcome}` : '结果待补充：请填写真实产出、记录或反馈；没有数据时不要编造数字。'}`;
    const questions = [
      { question: `为什么考虑转向${job.name}？`, answer: `先说希望解决的职业问题，再对照目标职责「${input.target || job.tasks[0]}」。用「${input.task}」说明已有经历的联系；尚未做过的部分明确说是待验证能力。` },
      { question: '有什么经历能证明你可以上手？', answer: `按背景、任务、做法、结果讲述：${input.role} → ${input.task} → ${input.method} → ${input.outcome || '补充真实结果或可展示产出'}。只使用能解释清楚的事实。` },
      { question: result.profile.stage === 'gap' ? '空窗期之后，为什么现在准备回来？' : '入职前，你准备优先补什么？', answer: result.profile.stage === 'gap' ? `如实说明空窗期间做过的事情和目前可投入的时间，不必披露私人细节。再用本周对「${job.name}」的岗位核查或练习说明准备情况；未完成的练习不要写成已经完成。` : `先核实${gaps.length ? gaps.slice(0, 2).join('、') : '目标岗位的实际要求'}，完成一次与「${job.tasks[0]}」相关的练习，再请从业者评价。` },
    ];
    const tasks = [
      ['第 1 天', '核对现实门槛', `搜索目标城市的 3 条「${job.name}」招聘信息，逐项记录学历、证书、经验、班次及薪资口径。`, '留下 3 条链接和比较记录；有不可满足的必要条件就暂停该方向。'],
      ['第 2 天', '找到可迁移的证据', `将「${input.task}」与${input.target ? `你填写的目标职责「${input.target}」` : `岗位常见任务「${job.tasks.slice(0, 2).join('、')}」`}逐项对照，写出共同点和未做过的部分。`, '列出至少 1 条有事实支持的能力，以及 1 条尚待确认的差距。'],
      ['第 3 天', '完成一个小练习', `${job.week1}。围绕「${job.tasks[0]}」保存一份过程记录，不把练习包装成工作经验。`, '有一份可以展示的练习或访谈记录。'],
      ['第 4 天', '整理简历草稿', `核对下方草稿的每一句话，围绕目标职责调整顺序；补上真实产出，删去无法证明的描述。`, '形成一段无虚构数字、能独立解释的经历描述。'],
      ['第 5 天', '准备面试表达', '用下方三个提纲各录一段不超过 90 秒的回答，听一遍并删去空泛承诺。', '能讲清做过什么、还缺什么、下一步怎么验证。'],
      ['第 6 天', '获得外部反馈', `联系一位${job.name}从业者核对练习和岗位要求；若准入条件已确认，也可投递 1–3 个匹配职位。`, '记录真实反馈或投递结果；没有回复也如实记录。'],
      ['第 7 天', '决定下一步', '比较兴趣、现实条件和外部反馈：继续补一项能力、调整目标岗位，或暂停这条路线。', '写下一条决定及依据。若门槛不符，换方向；若证据不足，再验证一周。'],
    ];
    const text = `职业重启行动包 · ${job.name}\n\n方向判断与待核实项\n${route.reasons.join("\n")}\n${route.caveat}\n自评尚未确认：${gaps.join("、") || "实际熟练度仍需验证"}\n薪资 ${job.sal}/月为本机岗位库与城市系数估算，非实时招聘。\n\n经历草稿（请自行核实后使用）\n${resume}\n\n面试提纲\n${questions.map(q => `${q.question}\n${q.answer}`).join('\n\n')}\n\n7 天验证计划\n${tasks.map((t, i) => `${input.completed?.includes(i) ? "[已记录完成]" : "[待验证]"} ${t[0]} · ${t[1]}\n${t[2]}\n完成标准：${t[3]}`).join('\n\n')}\n\n内容由本机根据自述整理，不是就业承诺；岗位库为待核查参考。`;
    return { job, route, gaps, resume, questions, tasks, text };
  }

  function render(result) {
    const kit = build(result);
    const input = result.action;
    return `<section class="rep-sec action-delivery">
      <div class="delivery-hero"><p class="rep-kicker">YOUR NEXT CHAPTER · 职业重启行动包</p>
      <h1>${esc(kit.job.name)}</h1>
      <p>今天先核对 3 条真实招聘信息。以下内容根据你的自述在本机整理，使用前请核实。</p>
      <div class="kit-toolbar"><button id="kit-export" class="btn btn-primary">下载行动包文本</button><button id="kit-edit" class="btn btn-ghost">修改经历与方向</button><button id="kit-backup" class="btn btn-ghost">导出诊断备份</button><button id="kit-share" class="btn btn-ghost">分享方向卡</button></div>
      </div><details class="delivery-evidence"><summary>方向依据与现实条件 <span>＋</span></summary>
      <ul>${kit.route.reasons.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="action-warning">${esc(kit.route.caveat || '推荐仅供探索，请先核实实际招聘要求。')} ${kit.gaps.length ? `自评中尚未确认：${esc(kit.gaps.join('、'))}。` : '自评技能匹配不代表具备岗位所需熟练度。'}</p>
      <p>学历参考：${esc(window.RB_DATA.EDU_RANK_LABEL[kit.job.req.edu])}；证书参考：${esc(kit.job.req.cert.join('、') || '岗位库未列出，需核实招聘要求')}；工作形态：${esc(kit.job.req.pat)}。</p>
      <p class="action-note">来源：本机岗位库与城市系数估算，未逐项核验，非实时招聘。${esc(kit.job.sal)} / 月不是已确认的入职薪资。你的经历与技能来自自述，未经过能力评估。</p>
      </details><section class="delivery-section"><h2><span>01</span>把经历写清楚</h2>
      <p>草稿只整理你提供的事实。请对照目标职责「${esc(input.target || kit.job.tasks[0])}」核对关联，不能直接认定已经具备目标岗位能力。</p>
      <textarea id="kit-resume" rows="7" maxlength="4000" aria-label="编辑经历草稿">${esc(input.resumeEdit ?? kit.resume)}</textarea>
      <button id="kit-copy" class="btn btn-primary">复制当前草稿</button><span id="kit-save-state" role="status"></span>
      </section><section class="delivery-section"><h2><span>02</span>让面试表达更从容</h2>
      ${kit.questions.map(q => `<article class="action-question"><h3>${esc(q.question)}</h3><p>${esc(q.answer)}</p></article>`).join('')}
      </section><section class="delivery-section"><h2><span>03</span>用一周，验证这个方向</h2><p>可按你每周能投入的时间分拆安排，外部访谈和反馈允许延后。完成指的是验证动作，不保证获得面试或工作。</p>
      <div class="action-checklist">${kit.tasks.map((t, i) => `<label class="action-task"><input type="checkbox" data-task="${i}" ${input.completed?.includes(i) ? 'checked' : ''}><span><strong>${t[0]} · ${t[1]}</strong><span>${esc(t[2])}</span><small>完成标准：${esc(t[3])}</small></span></label>`).join('')}</div>
      </section><section class="delivery-section"><h2>这份材料帮上忙了吗？</h2><p>选择用于本机记录和匿名产品统计，不代表就业结果。</p>
      <div class="kit-toolbar">${[['used','已经实际使用'],['revise','还需要很多修改'],['unhelpful','没有帮上忙']].map(([v,t]) => `<button class="btn btn-ghost" data-feedback="${v}" aria-pressed="${input.feedback === v}">${t}</button>`).join('')}</div>
      <p id="kit-feedback-state" role="status">${input.feedback ? '已记录你的反馈。' : ''}</p>
      </section><p class="action-note">清理浏览器会删除本机经历和任务记录。请私下保存诊断备份；换设备可导入备份，再凭订单号恢复购买权益。<a href="/restore.html">恢复权益</a> · <a href="/legal.html#terms">售后与服务说明</a></p>
    </section>`;
  }
  window.RB_ActionKit = { build, render, esc };
})();
