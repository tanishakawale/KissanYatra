import argparse,json
from pathlib import Path
import numpy as np
import tensorflow as tf
from sklearn.metrics import classification_report, confusion_matrix
import matplotlib.pyplot as plt
p=argparse.ArgumentParser();p.add_argument('test_dir');p.add_argument('--output',default='evaluation');a=p.parse_args();root=Path(__file__).parent; names=json.loads((root/'model/class_names.json').read_text()); model=tf.keras.models.load_model(root/'model/disease_model.keras'); ds=tf.keras.utils.image_dataset_from_directory(a.test_dir,class_names=names,image_size=(224,224),shuffle=False); y=[];pred=[]
for x,t in ds: y.extend(t.numpy());pred.extend(np.argmax(model.predict(x,verbose=0),axis=1))
out=Path(a.output);out.mkdir(exist_ok=True); labels=list(range(len(names))); report=classification_report(y,pred,labels=labels,target_names=names,output_dict=True,zero_division=0);(out/'metrics.json').write_text(json.dumps(report,indent=2)); cm=confusion_matrix(y,pred,labels=labels);np.savetxt(out/'confusion_matrix.csv',cm,delimiter=',',fmt='%d');fig,ax=plt.subplots(figsize=(12,10));im=ax.imshow(cm);fig.colorbar(im);ax.set(xlabel='Predicted class',ylabel='True class',title='Held-out disease evaluation');fig.tight_layout();fig.savefig(out/'confusion_matrix.png');print('Accuracy:',report['accuracy'])
