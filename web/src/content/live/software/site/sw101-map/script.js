for (const [id, s] of [['edit', '1'], ['see', '2']]) document.getElementById(id).addEventListener('click', () => document.querySelector('.wrap').setAttribute('data-s', s))
