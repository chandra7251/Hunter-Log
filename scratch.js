const fs = require('fs');
let code = fs.readFileSync('src/app/core/services/achievement.service.ts', 'utf8');

const map = {
  'awakening': 'shield-half-outline',
  'double_dungeon': 'skull-outline',
  'e_rank_hunter': 'star-outline',
  'd_rank_hunter': 'star-outline',
  'c_rank_hunter': 'star-outline',
  'b_rank_hunter': 'star-half-outline',
  'a_rank_hunter': 'star',
  's_rank_hunter': 'flame',
  'national_level': 'planet',
  'shadow_monarch': 'moon',
  'first_ton': 'barbell-outline',
  'ten_tons': 'barbell-outline',
  'fifty_tons': 'barbell',
  'hundred_tons': 'barbell',
  'half_million': 'trending-up',
  'one_million': 'diamond',
  'single_session_beast': 'flash',
  'first_pr': 'trophy-outline',
  'five_prs': 'trophy-outline',
  'twenty_prs': 'trophy',
  'fifty_prs': 'medal',
  'streak_3': 'flame-outline',
  'streak_7': 'flame-outline',
  'streak_14': 'flame',
  'streak_30': 'bonfire-outline',
  'streak_100': 'bonfire',
  'chest_c': 'body-outline',
  'chest_a': 'body',
  'chest_s': 'body',
  'back_c': 'body-outline',
  'back_a': 'body',
  'back_s': 'body',
  'legs_c': 'body-outline',
  'legs_a': 'body',
  'legs_s': 'body',
  'shoulders_a': 'body',
  'arms_a': 'body',
  'all_muscles_b': 'fitness',
  'arise': 'eye'
};

code = code.replace(/id: '([^']+)', title: '([^']+)', rank: '([^']+)', icon: '([^']+)'/g, (match, id, title, rank, oldIcon) => {
  const newIcon = map[id] || 'star-outline';
  return `id: '${id}', title: '${title}', rank: '${rank}', icon: '${newIcon}'`;
});

fs.writeFileSync('src/app/core/services/achievement.service.ts', code);
console.log('Replaced successfully.');
