export const SAMPLE_PROMPTS = [
  { id: 'p1', title: 'Yesterday', text: 'What did you do yesterday?', translation: '你昨天做了什么？', starters: 'First, I… Then I…' },
  { id: 'p2', title: 'Mountains or beach?', text: 'Would you rather visit the mountains or the beach? Why?', translation: '你更愿意去山区还是海边？为什么？', starters: 'I would rather… because…' },
  { id: 'p3', title: 'Longer breaks', text: 'Should schools have longer breaks?', translation: '学校应该延长课间休息时间吗？', starters: 'I think schools should… because…' },
  { id: 'p4', title: 'Weekend plans', text: 'What are you going to do this weekend?', translation: '这个周末你打算做什么？', starters: 'This weekend, I am going to…' },
  { id: 'p5', title: 'Favourite food', text: 'What is your favourite food? Describe it.', translation: '你最喜欢的食物是什么？请描述一下。', starters: 'My favourite food is… It tastes…' },
  { id: 'p6', title: 'Robots in class', text: 'Should robots teach in classrooms?', translation: '机器人应该在教室里教书吗？', starters: 'Robots could help by… but…' },
  { id: 'p7', title: 'Dream job', text: 'What is your dream job? Why?', translation: '你的理想职业是什么？为什么？', starters: 'My dream job is… because I enjoy…' },
  { id: 'p8', title: 'Phones at school', text: 'Should students use phones at school?', translation: '学生应该在学校使用手机吗？', starters: 'Phones are useful for…, but…' },
  { id: 'p9', title: 'A place you like', text: 'Describe a place you like and why.', translation: '描述一个你喜欢的地方以及原因。', starters: 'I like… because it is…' },
  { id: 'p10', title: 'Exercise', text: 'How much exercise should teenagers do every day?', translation: '青少年每天应该运动多少？', starters: 'Teenagers should… because…' },
  { id: 'p11', title: 'Same or different?', text: 'Is it better to live in a city or in the countryside?', translation: '住在城市好还是乡下好？', starters: 'Living in a city is…, but…' },
  { id: 'p12', title: 'Helping others', text: 'How can students help their community?', translation: '学生如何帮助自己的社区？', starters: 'Students can help by…' },
];

export const DEMO_ROSTER = [
  'Amara Chen', 'Li Wei', 'Sofia Rossi', 'Kenji Tanaka', 'Maya Patel', 'Tomás Silva',
  'Emma Novak', 'Yusuf Haddad', 'Nora Kim', 'Lucas Meyer',
].map((displayName, i) => ({ id: `demo-${i + 1}`, displayName, present: true }));

export const SAMPLE_ACTIVITY = {
  name: 'Demo speaking lesson',
  rounds: 4, speakingSeconds: 90, changeoverSeconds: 10,
  mode: 'simultaneous', oddPolicy: 'trio', promptIds: ['p1', 'p2', 'p3', 'p4'],
};
